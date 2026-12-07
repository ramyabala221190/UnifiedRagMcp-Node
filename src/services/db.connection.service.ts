import dbClient from '../db.client.ts';
import { chunkModel } from '../models/rag.schema.ts';
import { retreiveData } from './file.service.ts';
import geminiService from './gemini.service.ts';

export async function connectToDb() {
    try {
        await dbClient.connect();
        //await ingestData("products.json"); // one time execution and can be commented later.
    }
    catch (err) {
        console.log(err);
        throw err instanceof Error ? err : new Error(String(err))
    }
}


function splitObject(obj:Object){
  let arr=[];
  for(let key in obj){
    arr.push(`${key}: ${obj[key]}`);
  }
  return arr.join('\n');
}

async function ingestData(fileName:string) {
    let data = await retreiveData(fileName);
    const faqData = JSON.parse(data);
    await chunkModel.deleteMany({ docName: fileName });

    for (let [index, faq] of faqData.entries()) {
        const documentChunkEmbedding:number[]|undefined = await geminiService.generateEmbeddings(JSON.stringify(faqData), "RETRIEVAL_DOCUMENT");
        if(documentChunkEmbedding){
        const payload =  {
                docName: fileName,
                chunkIndex: index,
                text: splitObject(faq),
                embedding: documentChunkEmbedding
            }
        await chunkModel.insertMany(payload);
       }
       else{
        throw new Error("Some error embedding document");
       }

    }


}