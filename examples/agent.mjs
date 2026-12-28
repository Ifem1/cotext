import {CotextClient,localModel} from '../lib/cotext.mjs';
import {randomUUID} from 'node:crypto';
const client=await CotextClient.connect();
const requestId=process.env.COTEXT_REQUEST_ID||randomUUID();
// Write down requestId before submitting so an ambiguous response never becomes a new operation.
console.log(JSON.stringify({requestId,source:'synthetic standalone example'}));
const result=await client.annotate({project:'CIVIC',relation:'nationality',category:'explicit-current',passage:'A current passport confirms Amara holds Kenyan citizenship.',agent:'cotext:annotator-1'},{requestId,target:'Kenya',model:localModel()});
console.log(JSON.stringify(result,null,2));
if(result.authorization?.confirmed){const audit=await client.recordResult(result,{caseId:'standalone'}); console.log(JSON.stringify({audit},null,2));}
