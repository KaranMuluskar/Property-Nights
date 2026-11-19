import {tokenOptions} from '../shared/profileOptions.js';

const silhouettes: Record<string,string> = {
  car:'M3 15h3l3-5h7l3 5h2v4h-2a2.4 2.4 0 0 1-4.7 0H9.7A2.4 2.4 0 0 1 5 19H3zm7-4-2 4h9l-2-4z',
  burger:'M4 11a8 8 0 0 1 16 0zm-1 3h18v2H3zm1 4h16a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z',
  tower:'M6 21V7h4V3h5v4h3v14zm3-10v2h2v-2zm4 0v2h2v-2zm-4 4v2h2v-2zm4 0v2h2v-2z',
  phone:'M7 2h10q2 0 2 2v16q0 2-2 2H7q-2 0-2-2V4q0-2 2-2zm0 4v12h10V6zm4 13v1h2v-1z',
  train:'M3 18v-4l3-2V8h2v4h3V6h7v5h2v7h-2a2 2 0 0 1-4 0H9a2 2 0 0 1-4 0zm10-9v3h3V9z',
  crown:'m3 7 5 4 4-7 4 7 5-4-2 13H5zm4 10v1h10v-1z',
  rocket:'M12 2q6 5 5 13l3 5-6-2h-4l-6 2 3-5Q6 7 12 2zm0 6a2 2 0 1 0 0 4 2 2 0 1 0 0-4zm0 11 2 3h-4z',
  knight:'M5 21v-3l3-2 1-4-3 1-3-2 2-4 5-2 1-3 5 3q4 5 2 13l2 1v2zm4-12h2V7H9z',
  robot:'M11 2h2v3h5l2 2v8l-2 2H6l-2-2V7l2-2h5zM7 9v3h2V9zm8 0v3h2V9zm-7 6h8v-1H8zm-2 4h4v3H6zm8 0h4v3h-4z',
  sneaker:'M3 6h5l3 4 3 1 3 3 4 1 1 3v3H2v-4zm6 5-1 1 3 2 1-1zm4 3-1 1 3 2 1-1z',
};

export const tokenName=(id:string)=>tokenOptions.find(([type])=>type===id)?.[1]??'Race car';
export function TokenGlyph({type}: {type:string}){
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fillRule="evenodd" d={silhouettes[type]??silhouettes.car}/></svg>;
}
