import { EmbedContentResponse, GoogleGenAI, type Interactions } from "@google/genai";
import mongoose, { type HydratedDocument } from "mongoose";
import { type IEmbedding, type IConversation, type IMessage } from "../models/model.ts";
import { chunkModel, conversationModel } from "../models/rag.schema.ts";
import { Client } from "@modelcontextprotocol/client";

class GeminiService {

  private static instance: GeminiService | undefined = undefined;
  private readonly apiKey = process.env.GEMINI_API_KEY || "";
  private readonly geminiModel = process.env.GEMINI_MODEL_NAME || "";
  genAi: GoogleGenAI | undefined = undefined;
  vectorIndexName: string = "rag";

  constructor() {
    if (!this.apiKey) {
      throw new Error("API key is not provided");
    }

    if (!this.geminiModel) {
      throw new Error("Gemini model not provided");
    }

    this.genAi = new GoogleGenAI({ apiKey: this.apiKey });

  }

  static getInstance(): GeminiService {
    if (!this.instance) {
      this.instance = new GeminiService();
    }
    return this.instance;
  }

  async generateEmbeddings(data: string, taskType = "RETRIEVAL_QUERY") {
    /**
     * Use gemini-embedding-001 and explicitly pass taskType so the embedding model optimizes the 
     * vector space differently for stored documents versus user queries. You can also set
     *  outputDimensionality (e.g., 768) to reduce database storage and speed up search without
     *  losing significant accuracy.
     */
    if (this.genAi) {

      const response: EmbedContentResponse = await this.genAi.models.embedContent({
        model: 'gemini-embedding-001',
        contents: data,
        config: { taskType: taskType, outputDimensionality: 768 },
      });
      if (response.embeddings) {
        return response.embeddings.map(e => e.values)[0];
      }
      return [];
    }
    console.error(`genAI is not defined`);
    return [];

  }

  async searchChunks(
    question: string,
    limit = 5,
    minScore = 0.65
  ): Promise<IEmbedding[]> {
    const queryVector = await this.generateEmbeddings(question);
    if (queryVector) {
      return await chunkModel
        .aggregate([
          {
            $vectorSearch: {
              index: this.vectorIndexName, // Name of your Vector Search index
              path: "embedding",
              queryVector: queryVector,
              numCandidates: limit * 10, // Candidate pool for ANN search
              limit,
            },
          },
          {
            $project: {
              _id: 0,
              text: 1,
              source: 1,
              chunkIndex: 1,
              score: { $meta: "vectorSearchScore" },
            },
          },
          {
            $match: {
              score: { $gte: minScore },
            },
          },
        ])
    }
    return [];

  }

  async createNewConversation(userPrompt: string) {
    console.log("creating new conversation")
    const new_conversation_payload: Partial<IConversation> = {
      messages: [],
      interaction_id: undefined,
      title:userPrompt
    }
    return await conversationModel.create(new_conversation_payload);
  }

  async fetchAllConversations() {
    try {
      console.log("fetching all conversations");
      const allConversations: HydratedDocument<IConversation>[] | null = await conversationModel.find({}, { _id: 1, messages: 1, title: 1 }).sort({updatedAt:-1});
      if (allConversations) {
        return allConversations.map(x => x.toObject());
      }
      return [];
    }
    catch (err) {
      console.log(err);
      throw err instanceof Error ? err : new Error(String(err))
    }
  }

  async fetchConversationDetails(conversation_id: string) {
    console.log("fetching existing conversation details");
    let existing_conversation: HydratedDocument<IConversation> | null = await conversationModel.findById(new mongoose.Types.ObjectId(conversation_id));
    if (!existing_conversation) {
      throw new Error("Conversation not found");
    }
    return existing_conversation;
  }

  async updateConversation(conversation: HydratedDocument<IConversation>, response: string = "", userPrompt: string, interaction_id: string | undefined) {
    console.log("updating conversation");
    const updated_messages: IMessage[] = conversation.messages.concat(
      {
        role: "user", text: userPrompt
      },
      {
        role: "assistant", text: response
      }
    )

    return await conversationModel.findByIdAndUpdate(
      conversation._id,
      {
        $set: {
          interaction_id: interaction_id,
          messages: updated_messages
        }
      },
      { new: true, runValidators: true })
  }

  retrievePayload(message: string, interaction_id:string|undefined, tools: Interactions.Function[], functionResults: { type: "function_result"; name: any; call_id: any; result: string }[]) {
    return {
      model: this.geminiModel.toString(),
      previous_interaction_id: interaction_id,
      input: functionResults.length ? functionResults : message,
      tools: tools
    }
  }

  async generateResponse(mcpClient: Client, tools: Interactions.Function[], message: string, conversation_id: string | undefined) {
    try {
      //generate text using interactions.create()
      /***
       * The Interactions API centers around a core resource: the Interaction
       *  It acts as a session record, containing the entire history of an interaction as a chronological sequence of execution steps.
       * 
       */
      let conversation: HydratedDocument<IConversation> | null = conversation_id == undefined ? await this.createNewConversation(message) : await this.fetchConversationDetails(conversation_id)
      if (!conversation) {
        throw new Error("Conversation not found");
      }
      let payload = this.retrievePayload(message, conversation.toObject().interaction_id, tools, []);
      
      if (this.genAi) {
        let interaction = await this.genAi.interactions.create(payload);

        while (true) {
          //keeps calling tools until final answer is generated
          const steps = Array.isArray(interaction.steps) ? interaction.steps : [];
          const functionCalls = steps.filter(x => x.type === "function_call");

          if (functionCalls.length == 0) {
            break;
          }

          const functionResults = await Promise.all(
            functionCalls.map(async (fc: any) => {
              const toolResult = await mcpClient.callTool({
                name: fc.name,
                arguments: fc.arguments ?? {},
              });

              console.log(toolResult);

              return {
                type: "function_result" as const,
                name: fc.name,
                call_id: fc.id,
                result: JSON.stringify(toolResult),
              };
            })
          );
          let payload = this.retrievePayload(message, interaction.id, tools, functionResults);
          interaction = await this.genAi.interactions.create(payload);
        }

        await this.updateConversation(conversation, interaction.output_text, message, interaction.id);
        return {
          answer: interaction.output_text,
          conversationId: conversation.toObject()._id
        }
      }
      else {
        throw new Error("Faced some error processing the request");
      }
    }
    catch (err) {
      console.log(err);
     throw err instanceof Error ? err : new Error(String(err))
    }
  }

}

export default GeminiService.getInstance();