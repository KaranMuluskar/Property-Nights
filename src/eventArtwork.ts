export function chanceInk(side:number){
  return ['#a83373','#217891','#207eaa','#b26728'][side]??'#a83373';
}

export function paintEventIcon(
  ctx:CanvasRenderingContext2D, community:boolean, side:number, x:number, y:number, size:number
){
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(size/100,size/100);
  ctx.lineCap='round';
  ctx.lineJoin='round';

  if(community){
    // An original open chest, using the small blue silhouette from the reference.
    const shape=(points:number[][],fill:string)=>{
      ctx.beginPath();
      points.forEach(([px,py],i)=>i?ctx.lineTo(px,py):ctx.moveTo(px,py));
      ctx.closePath();
      ctx.fillStyle=fill;
      ctx.fill();
      ctx.stroke();
    };
    ctx.rotate(-.19);
    ctx.strokeStyle='#183d60';
    ctx.lineWidth=4.5;
    shape([[-33,-12],[-26,-34],[23,-39],[36,-19],[24,-6],[-26,-2]],'#73b8e2');
    shape([[-24,-12],[-19,-27],[20,-31],[27,-20],[21,-15]],'#285c89');
    shape([[-35,-9],[-17,-1],[33,-11],[32,21],[-16,35],[-34,23]],'#398cc5');
    shape([[-17,-1],[33,-11],[32,21],[-16,35]],'#68b5dc');
    shape([[-28,-10],[-17,-2],[31,-12],[23,-19]],'#183d60');
    shape([[2,1],[13,-1],[13,12],[3,15]],'#f8e4a8');
    ctx.strokeStyle='#d9f0fc';
    ctx.lineWidth=3.5;
    ctx.beginPath();ctx.moveTo(-12,23);ctx.lineTo(24,13);ctx.stroke();
  }else{
    ctx.rotate(-.11);
    ctx.strokeStyle=chanceInk(side);
    ctx.lineWidth=12;
    ctx.beginPath();
    ctx.moveTo(-19,-18);
    ctx.bezierCurveTo(-17,-43,22,-46,23,-20);
    ctx.bezierCurveTo(24,-3,-4,-5,-4,13);
    ctx.stroke();
    ctx.fillStyle=ctx.strokeStyle;
    ctx.beginPath();ctx.arc(-4,29,6.6,0,Math.PI*2);ctx.fill();
  }
  ctx.restore();
}
