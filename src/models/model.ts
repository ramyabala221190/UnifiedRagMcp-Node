
export interface IChunk {
  embedding: number[],
  text: string,
  chunkIndex: number,
  docName: string
}

export interface IEmbedding {
  text: string;
  source: string;
  chunkIndex: number;
  score: number;
}

export interface IMessage {
  role: string,
  text: string,
}

export interface IConversation {

  createdAt: Date, //this will be added by schema so need to add to interface
  updatedAt: Date  // this will be added by schema so need to add to interface
  messages: IMessage[],
  interaction_id: string | undefined,
  title: string
}