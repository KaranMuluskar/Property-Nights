import{describe,it,expect}from'vitest';import{board}from'./board.js';import{act,canBuild,createGame,rent,type Game,type Profile}from'./game.js';
const profile=(id:string):Profile=>({id,name:id,avatar:'🎲',color:'#abcdef',token:'car',games:0,wins:0});
function started(){let g=createGame('TEST',profile('a'));g.players.push({...g.players[0],id:'b',name:'b'});g=act(g,'a',{type:'ready'});g=act(g,'b',{type:'ready'});return act(g,'a',{type:'start'});}

function rollAndMove(game:Game,dice:[number,number]){
  const rolled=act(game,'a',{type:'roll'},()=>dice);
  return rolled.phase==='move'?act(rolled,'a',{type:'move'}):rolled;
}

it('resumes separate event decks after reload and wraps each after card sixteen',()=>{
  let game=started();
  const spaces=board(40);
  const landOn=(event:'chance'|'community')=>{
    const index=spaces.findIndex(space=>space.event===event);
    game.players[0].position=index-2;
    game.phase='roll';
    game.doubles=0;
    game=rollAndMove(game,[1,1]);
  };
  game.eventDecks={chance:15,community:8};
  landOn('chance');
  expect(game.players[0].position).toBe(0);
  expect(game.eventDecks).toEqual({chance:0,community:8});
  game=JSON.parse(JSON.stringify(game));
  landOn('community');
  expect(game.history[0]).toContain('Community Chest: Collect proceeds');
  expect(game.eventDecks).toEqual({chance:0,community:9});
  landOn('chance');
  expect(game.history[0]).toContain('Chance: A generous neighbor');
  expect(game.eventDecks).toEqual({chance:1,community:9});
});

describe('WP-2 movement and voting',()=>{
  it('preserves the rolled result across save/reload and only lets the active player move once',()=>{
    const rolled=act(started(),'a',{type:'roll'},()=>[2,3]);
    expect(rolled.phase).toBe('move');
    expect(rolled.players[0].position).toBe(0);
    const restored=JSON.parse(JSON.stringify(rolled)) as Game;
    expect(()=>act(restored,'b',{type:'move'})).toThrow();
    expect(()=>act(restored,'a',{type:'roll'})).toThrow();
    const moved=act(restored,'a',{type:'move'});
    expect(moved.players[0].position).toBe(5);
    expect(()=>act(moved,'a',{type:'move'})).toThrow();
  });

  it('opens a persistent vote for an unaffordable deed and requires three Yes votes from four peers',()=>{
    let game=started();
    for(const id of ['c','d','e'])game.players.push({...game.players[1],id,name:id});
    game.players[0].cash=0;
    game=rollAndMove(game,[1,2]);
    expect(game.pending).toMatchObject({type:'auctionVote',yesRequired:3});
    expect(()=>act(game,'a',{type:'voteAuction',data:{yes:true}})).toThrow();
    game=act(game,'b',{type:'voteAuction',data:{yes:true}});
    game=JSON.parse(JSON.stringify(game));
    expect(()=>act(game,'b',{type:'voteAuction',data:{yes:true}})).toThrow();
    game=act(game,'c',{type:'voteAuction',data:{yes:true}});
    game=act(game,'d',{type:'voteAuction',data:{yes:false}});
    game=act(game,'e',{type:'voteAuction',data:{yes:false}});
    expect(game.pending).toBeNull();
    expect(game.ownership.whitechapel).toBeUndefined();
    expect(game.phase).toBe('end');
  });
});

it('opens a bank auction as soon as two of three eligible players approve',()=>{
  let g=started();
  for(const id of ['c','d'])g.players.push({...g.players[1],id,name:id});
  g=rollAndMove(g,[1,2]);
  g=act(g,'a',{type:'decline'});
  expect(g.pending).toMatchObject({type:'auctionVote',yesRequired:2});
  for(const actor of ['b','c'])g=act(g,actor,{type:'voteAuction',data:{yes:true}});
  expect(g.pending?.type).toBe('auction');
});

describe('Jail and Just Visiting',()=>{
  it.each([40,52] as const)('keeps normal landings out of jail on the %i-space board',size=>{
    const game=started();
    game.config.size=size;
    game.players[0].position=size/4-4;
    const result=rollAndMove(game,[2,2]);
    expect(result.players[0].position).toBe(size/4);
    expect(result.players[0].jail).toBe(0);
    expect(result.history[0]).toContain('just visiting');
  });

  it.each([40,52] as const)('sends players to jail from the designated space or cards on the %i-space board',size=>{
    const spaces=board(size);
    const destinations=[
      spaces.findIndex(s=>s.kind==='gotojail'),
      spaces.findIndex(s=>s.event==='chance'),
      spaces.findIndex(s=>s.event==='community')
    ];
    for(const destination of destinations){
      const game=started();
      game.config.size=size;
      game.deck=7;
      game.players[0].position=(destination-2+size)%size;
      const result=rollAndMove(game,[1,1]);
      expect(result.players[0].position).toBe(size/4);
      expect(result.players[0].jail).toBe(3);
      expect(result.extraRoll).toBe(false);
    }
  });

  it('sends a player to jail on the third double before moving',()=>{
    let game=started();
    game.ownership.utility1='a';
    game.ownership['vine']='a';
    for(let i=0;i<2;i++){
      game=rollAndMove(game,[6,6]);
      if(game.pending?.type==='purchase')game=act(game,'a',{type:'buy'});
      game=act(game,'a',{type:'end'});
    }
    expect(game.players[0].position).toBe(24);
    game=rollAndMove(game,[2,2]);
    expect(game.players[0].position).toBe(10);
    expect(game.players[0].jail).toBe(3);
    expect(game.extraRoll).toBe(false);
    expect(game.history[0]).toContain('three doubles');
  });
});
describe('boards and deeds',()=>{it('has required spaces and stable themed economics',()=>{const a=board(40),b=board(52);expect(a).toHaveLength(40);expect(b).toHaveLength(52);expect(a.filter(s=>s.kind==='property')).toHaveLength(22);expect(b.filter(s=>s.kind==='property')).toHaveLength(28);expect(a.filter(s=>s.kind==='event')).toHaveLength(6);expect(b.filter(s=>s.kind==='event')).toHaveLength(10);expect(b.filter(s=>s.kind==='utility')).toHaveLength(4);expect(a.filter(s=>s.kind.endsWith('Tax'))).toHaveLength(2);expect(b.filter(s=>s.kind.endsWith('Tax'))).toHaveLength(2);expect(a[1].rents).toEqual([20000,100000,300000,900000,1600000,2500000]);expect(a.find(s=>s.id==='piccadilly')?.rents?.[0]).toBe(220000);expect(a[39].rents).toEqual([500000,2000000,6000000,14000000,17000000,20000000]);expect(b.find(s=>s.id==='northumberland')?.group).toBe('coral');});});
describe('authoritative turns',()=>{it('rejects repeat rolls and purchases',()=>{let g=started();g=rollAndMove(g,[1,2]);expect(g.pending?.type).toBe('purchase');expect(()=>act(g,'a',{type:'roll'})).toThrow();g=act(g,'a',{type:'buy'});expect(g.ownership.whitechapel).toBe('a');expect(g.players[0].cash).toBe(11400000);expect(g.history[0]).toContain(board(40)[3].names[1]);expect(()=>act(g,'a',{type:'buy'})).toThrow();});it('transfers rent and enforces even building',()=>{let g=started();g.ownership['old-kent']='a';g.ownership.whitechapel='a';expect(rent(g,board(40)[1],7)).toBe(40000);expect(canBuild(g,'old-kent','a')).toBe(true);g=act(g,'a',{type:'build',data:{id:'old-kent'}});expect(canBuild(g,'old-kent','a')).toBe(false);expect(canBuild(g,'whitechapel','a')).toBe(true);});it('runs an auction after decline',()=>{let g=started();g=rollAndMove(g,[1,2]);g=act(g,'a',{type:'decline'});expect(g.pending?.type).toBe('auctionVote');g=act(g,'b',{type:'voteAuction',data:{yes:true}});g=act(g,'b',{type:'bid',data:{value:'500',unit:'K'}});g=act(g,'a',{type:'pass'});expect(g.ownership.whitechapel).toBe('b');expect(g.players[1].cash).toBe(11500000);});});
describe('two dice rule',()=>{it('moves by the sum and rejects an unearned extra roll',()=>{let g=started();g=rollAndMove(g,[2,2]);expect(g.lastRoll).toEqual([2,2]);expect(g.players[0].position).toBe(4);expect(g.extraRoll).toBe(false);g=act(g,'a',{type:'end'});expect(g.turn).toBe(1);expect(()=>act(g,'a',{type:'roll'})).toThrow();});it('grants a bonus only after resolving double sixes',()=>{let g=started();g=rollAndMove(g,[6,6]);expect(g.players[0].position).toBe(12);expect(g.extraRoll).toBe(true);expect(()=>act(g,'a',{type:'roll'})).toThrow();g=act(g,'a',{type:'buy'});g=act(g,'a',{type:'end'});expect(g.turn).toBe(0);expect(g.phase).toBe('roll');g=rollAndMove(g,[1,2]);expect(g.players[0].position).toBe(15);expect(g.extraRoll).toBe(false);});});
describe('tax spaces',()=>{it('uses configured one-time bank payments',()=>{let g=createGame('TAX',profile('a'));g.players.push({...g.players[0],id:'b',name:'b'});g=act(g,'a',{type:'config',data:{incomeTax:500000,superTax:1000000}});g=act(g,'a',{type:'ready'});g=act(g,'b',{type:'ready'});g=act(g,'a',{type:'start'});g=rollAndMove(g,[2,2]);expect(g.players[0].position).toBe(4);expect(g.players[0].cash).toBe(11500000);expect(g.history[0]).toContain('Income Tax');g.players[0].position=36;g.phase='roll';g=rollAndMove(g,[1,1]);expect(g.players[0].position).toBe(38);expect(g.players[0].cash).toBe(10500000);});});
