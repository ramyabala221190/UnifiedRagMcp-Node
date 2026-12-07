import mongoose from "mongoose";
import { type IChunk, type IConversation, type IMessage } from "./model.ts";

const chunkSchema = new mongoose.Schema<IChunk>({
  embedding: { type: [Number], required: true },
  docName: { type: String, required: true },
  text: { type: String, required: true },
  chunkIndex: { type: Number, required: true }
})

const messageSchema = new mongoose.Schema<IMessage>({
    role: { type: String, required: true },
    text: { type: String, required: true },
}, { timestamps: true })

const conversationsSchema = new mongoose.Schema<IConversation>({
    interaction_id: { type: String, required: false, default: undefined },
    messages: { type: [messageSchema], required: true, default: [] },
    title: {type:String,required:true}
}, { timestamps: true })

const conversationModel=mongoose.model('Conversations', conversationsSchema);
const chunkModel=mongoose.model("Chunk", chunkSchema);

export {conversationModel,chunkModel };
 