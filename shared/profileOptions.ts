export const tokenOptions=[
  ['car','Race car'],['burger','Burger'],['tower','Skyscraper'],['phone','Smartphone'],
  ['train','Steam train'],['crown','Crown'],['rocket','Rocket'],['knight','Chess knight'],['robot','Robot'],['sneaker','Sneaker']
] as const;
export const tokenColors=['#dcb375','#d87373','#e59b55','#c8b557','#72b882','#44a5af','#689bdb','#9d81ca','#d286b4','#bbb9c4'];
export type Preferences={theme:'normal'|'dark'|'device';graphics:'auto'|'high'|'medium'|'low';motion:'full'|'reduced';volume:number};
export const defaultPreferences:Preferences={theme:'dark',graphics:'auto',motion:'full',volume:0};

export function validPreferences(value:unknown): value is Preferences{
  if(!value||typeof value!=='object')return false;
  const p=value as Preferences;
  return ['normal','dark','device'].includes(p.theme)&&['auto','high','medium','low'].includes(p.graphics)&&
    ['full','reduced'].includes(p.motion)&&Number.isInteger(p.volume)&&p.volume>=0&&p.volume<=100;
}
