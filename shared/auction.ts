export type AuctionVote={
  type:'auctionVote';
  space:number;
  voters:string[];
  yesRequired:number;
  votes:Record<string,boolean>;
};

export type Auction={
  type:'auction';
  space:number;
  bid:number;
  leader:string|null;
  passed:string[];
  seller?:string;
};

export const bidUnits={K:{multiplier:1_000,step:50},M:{multiplier:1_000_000,step:.1}};

export function parseBid(value:unknown,unit:unknown,currentBid:number){
  if((unit!=='K'&&unit!=='M')||typeof value!=='string'||!/^\d+(?:\.\d{1,3})?$/.test(value)){
    throw new Error('Enter a bid and choose K or M');
  }
  const {multiplier,step}=bidUnits[unit];
  // Parse decimal text as thousandths to avoid floating point rounding on bids.
  const [whole,fraction='']=value.split('.');
  const thousandths=Number(whole)*1000+Number(fraction.padEnd(3,'0'));
  const bid=thousandths*(multiplier/1000);
  if(!Number.isSafeInteger(bid)||bid-currentBid<step*multiplier){
    throw new Error(`The bid must increase by at least ${step}${unit}`);
  }
  return bid;
}
