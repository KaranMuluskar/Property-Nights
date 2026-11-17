export type EventDeck = 'chance' | 'community';
type Card = {text:string} & (
  {effect:'cash'; amount:number} | {effect:'go'|'jail'|'jailPass'}
);

export const eventCards = {
  chance:[
    {text:'A generous neighbor sends a gift.',effect:'cash',amount:200_000},
    {text:'Street festival prize!',effect:'cash',amount:500_000},
    {text:'Emergency roof repairs are due.',effect:'cash',amount:-300_000},
    {text:'Collect a travel rebate.',effect:'cash',amount:400_000},
    {text:'Pay for unexpected roadworks.',effect:'cash',amount:-200_000},
    {text:'Take a scenic trip to GO.',effect:'go'},
    {text:'Find a spare jail release pass.',effect:'jailPass'},
    {text:'Go directly to jail.',effect:'jail'},
    {text:'A film crew rents your frontage.',effect:'cash',amount:350_000},
    {text:'Replace a damaged storefront sign.',effect:'cash',amount:-150_000},
    {text:'Collect a trade fair bonus.',effect:'cash',amount:300_000},
    {text:'Pay an express delivery surcharge.',effect:'cash',amount:-100_000},
    {text:'A cancelled booking pays out.',effect:'cash',amount:250_000},
    {text:'Settle an unexpected permit fee.',effect:'cash',amount:-250_000},
    {text:'Win an architecture competition.',effect:'cash',amount:450_000},
    {text:'Your train terminates at GO.',effect:'go'}
  ],
  community:[
    {text:'The community fair pays out a prize.',effect:'cash',amount:150_000},
    {text:'The neighborhood improvement fund awards a grant.',effect:'cash',amount:350_000},
    {text:'Contribute to the local library renovation.',effect:'cash',amount:-150_000},
    {text:'Receive a refund from the residents’ association.',effect:'cash',amount:200_000},
    {text:'Contribute to playground maintenance.',effect:'cash',amount:-100_000},
    {text:'Join the neighborhood parade at GO.',effect:'go'},
    {text:'The community legal clinic gives you a jail release pass.',effect:'jailPass'},
    {text:'Report directly to jail on a court order.',effect:'jail'},
    {text:'Collect proceeds from a neighborhood garage sale.',effect:'cash',amount:250_000},
    {text:'Help fund an emergency shelter.',effect:'cash',amount:-200_000},
    {text:'Your garden wins the neighborhood award.',effect:'cash',amount:300_000},
    {text:'Pay your share of street lighting repairs.',effect:'cash',amount:-250_000},
    {text:'Collect a community energy rebate.',effect:'cash',amount:200_000},
    {text:'Contribute to the block cleanup.',effect:'cash',amount:-50_000},
    {text:'Receive the local volunteer award.',effect:'cash',amount:400_000},
    {text:'Volunteer at the community welcome desk at GO.',effect:'go'}
  ]
} as const satisfies Record<EventDeck,readonly Card[]>;
