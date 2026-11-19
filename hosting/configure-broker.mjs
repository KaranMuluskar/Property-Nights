import {createPrivateKey,createPublicKey,generateKeyPairSync} from 'node:crypto';
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';

const config=JSON.parse(readFileSync(process.argv[2],'utf8'));
const project=config.projectId;
if(!/^[a-z][a-z0-9-]{4,29}$/.test(project??'')||!config.apiKey||!config.appId)throw Error('Supply the Firebase Web App configuration JSON');
const envFile=resolve('.env');
if(existsSync(envFile))process.loadEnvFile(envFile);
if(process.env.FIREBASE_PROJECT_ID&&process.env.FIREBASE_PROJECT_ID!==project)throw Error('This host already targets another Firebase project');
const privateKey=process.env.PN_BRIDGE_PRIVATE_KEY
  ?createPrivateKey({key:Buffer.from(process.env.PN_BRIDGE_PRIVATE_KEY,'base64'),type:'pkcs8',format:'der'})
  :generateKeyPairSync('ec',{namedCurve:'prime256v1'}).privateKey;
const local=existsSync(envFile)?readFileSync(envFile,'utf8'):'';
const retained=local.split(/\r?\n/).filter(line=>!/^\s*(FIREBASE_PROJECT_ID|PN_BRIDGE_PRIVATE_KEY)=/.test(line));
const signature=privateKey.export({type:'pkcs8',format:'der'}).toString('base64');
writeFileSync(envFile,retained.join('\n').trimEnd()+'\nFIREBASE_PROJECT_ID='+project+'\nPN_BRIDGE_PRIVATE_KEY='+signature+'\n',{mode:0o600});
const firebase={projectId:project,appId:config.appId,apiKey:config.apiKey,authDomain:project+'.firebaseapp.com'};
const bridgePublicKey=createPublicKey(privateKey).export({format:'jwk'});
writeFileSync('hosting/auth-site/public/config.json',JSON.stringify({firebase,bridgePublicKey},null,2));
console.log('Created the public Firebase configuration and retained the signing key on this laptop.');
