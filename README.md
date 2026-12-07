npm i --save express cors @google/genai compute-cosine-similarity

npm i --save-dev @types/express @types/cors typescript

Use --env-file to pass the env file path

nodemon not needed to detect changes. --watch flag suffices in latest node versions

 .env files are excluded from version control for security reasons. CI/CD platforms like GitHub Actions, GitLab CI, and Vercel have their own environment secret configuration — variables must be explicitly set there. dotenv only loads .env when the file physically exists.

# Integrating gemini api with Nodejs for RAG

## Steps

1. In db.client.ts, we are connecting to mongodb atlas cluster.

2. In db.connection.service.ts, we are calling the method in db.client.ts which connects to the cluster. Also we are embedding the data
present in faq.json and products.json via the ingestData(). Once they are embeddded, we need not call the method again and again.
Its just 1 time step unless you are updating the file.
Embedding is a numerical representation (a list of numbers called a vector) of text, such as a word, sentence, or document chunk. An embedding model converts text into these vectors so that texts with similar meanings sit close together in mathematical space.

In this ingestData(), we are first getting the data from the file using retrieveData(). Next we are deleting any existing data
in the chunks collection.
We are iterating through the array of objects in the file so that each object can be treated as a chunk.
We are embedding each object using the generateEmbeddings() in the gemini.service.ts and then inserting the embedded data into the
chunks collection.

```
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
```

3. Every time the angular app sends the message to the backend via /api/chat, it will send 2 fields in the payload: connectionId and message.
Every time the user starts a new chat, its a new conversation. Every message in a conversation is an interaction.
So we have an interaction id and a conversation id. You can multiple interaction ids associated with a conversation id.

If the conversation id in the payload id is undefined, it means its a new conversation that needs to be created and all further interactions
we be a part of this conversation.

If i switch to some other existing conversation, the conversationId from the UI will not be undefined. This way all further messages/interactions will be linked to this particular conversation and no new conversation will be created.

4. We need to convert the message from the user into embeddings as well. 
Before we can do this step, its important to create a vector search index in the mongo db atlas cluster as below. Below is the json to be used.
We have named the index as "rag" when creating it. We have referenced the same name in the searchChunks() method as well.
```
{
  "fields": [
    {
      "type": "vector",
      "path": "embedding",
      "numDimensions": 768,
      "similarity": "cosine"
    }
  ]
}

```
![alt text](docs/image.png)

![alt text](docs/image-1.png)

![alt text](docs/image-2.png)

In the  searchChunks(question, limit = 5, minScore = 0.65) in gemini.service.ts, we are embedding the user's question into a query vector and runs a MongoDB $vectorSearch aggregation on chunkModel (using this.vectorIndexName and numCandidates = limit * 10). It projects text, source, chunkIndex, and score, then filters results to keep only matches with a score of at least minScore, returning up to limit chunks (or [] if embedding fails). 

Basically vector search compares the query vector (generated from the user's message) against the stored vectors of your document chunks in the
chunks collection to find the closest semantic matches.$vectorSearch looks at the embedding field on documents in chunkModel and finds chunks whose vectors sit closest to queryVector (using a distance/similarity metric configured on this.vectorIndexName), evaluating up to numCandidates (limit * 10) candidates for speed.
Each candidate gets a score (vectorSearchScore), and $match drops any chunk below minScore (0.65) before returning up to limit (5) matching chunks (text, source, chunkIndex, and score).


generateEmbeddings(data, taskType = "RETRIEVAL_QUERY"): Converts input text into a 768-dimensional vector using the gemini-embedding-001 model and the specified taskType. It returns the first embedding vector array, or an empty array if this.genAi is uninitialized or no embeddings are returned. We use the same method for embedding the document as well. The difference was in the taskType passed to the method.

5. Once the closely matched results are available,,we call generateResponse() in the gemini.service.ts
generateResponse(message, prompt, conversation_id): Loads an existing conversation by conversation_id or creates a new one from message, throwing an error if none is found. It sends prompt along with the prior interaction_id and configured model to this.genAi.interactions.create(...), persists the response and new interaction ID via updateConversation(...), and returns { answer, conversationId }. Any failure is logged and rethrown as "Error from GeminiAPI Provider".

So if
conversationId is undefined ---> create a new conversation ---> create new interaction---> link the interaction to the conversation
conversationId exists ---> create a new interaction ---> link the interaction to the existing conversation.
Its very important to return the conversationId and the response back to the UI.

# MCP integration

1. Install the mcp client/server packages along with zod.

```
npm i --save @modelcontextprotocol/client @modelcontextprotocol/server @modelcontextprotocol/node zod
```
With an Angular frontend talking to a single Node.js/TypeScript backend that holds RAG documents, exposes your own MCP APIs, and connects to external systems, your Node.js backend should act as a **central AI Orchestrator (MCP Host/Client) and MCP Server**.

Your Angular frontend should **not** connect directly to external MCP servers. Instead, Angular talks only to your Node.js backend over standard REST/SSE/WebSockets, keeping API keys, routing logic, and credentials secure on the server.

---

### 1. Recommended Architecture

```text
[ Angular Chatbot UI ]
         │  (REST / SSE / WebSocket)
         ▼
┌───────────────────────────────────────────────────────────────────┐
│                     Node.js / TS Backend                          │
│                                                                   │
│  ┌─────────────────────────────────────────────────────────────┐  │
│  │               Gemini Orchestrator & Router                  │  │
│  │         (@google/genai + Context Routing Strategy)          │  │
│  └───────┬──────────────────────┬──────────────────────┬───────┘  │
│          │                      │                      │          │
│          ▼                      ▼                      ▼          │
│  ┌───────────────┐      ┌───────────────┐      ┌───────────────┐  │
│  │  Local RAG    │      │  Local Tools  │      │  MCP Client   │  │
│  │ (Vector Store)│      │ (Direct Call) │      │ (HTTP/Stdio)  │  │
│  └───────▲───────┘      └───────▲───────┘      └───────┬───────┘  │
│          │                      │                      │          │
│  ┌───────┴──────────────────────┴───────┐              │          │
│  │   Your MCP Server (/mcp endpoint)    │              │          │
│  │  (Exposes RAG & internal APIs to     │              │          │
│  │   other external MCP clients)        │              │          │
│  └──────────────────────────────────────┘              │          │
└────────────────────────────────────────────────────────┼──────────┘
                                                         │
                                                         ▼
                                            ┌────────────────────────┐
                                            │ External MCP Servers   │
                                            │ (Weather, Jira, DBs)   │
                                            └────────────────────────┘

```

---

### 2. How Each Role Maps to MCP

| Responsibility | MCP Component / Pattern | Why |
| --- | --- | --- |
| **Angular Chatbot $\leftrightarrow$ Node.js** | **Standard HTTP / SSE** (not MCP) | Keeps external API keys off the browser, centralizes auth/rate-limiting, and gives Angular a clean UI-friendly chat contract. |
| **Node.js $\rightarrow$ External Systems** | **`MCP Client`** (`StreamableHTTPClientTransport` or `StdioClientTransport`) | Connects to third-party or separate microservice MCP servers (e.g., Weather, GitHub, Slack, CRM) and passes them into `@google/genai` via `mcpToTool(...)`. |
| **Node.js $\rightarrow$ External MCP Consumers** | **`MCP Server`** (`StreamableHTTPServerTransport` at `/mcp`) | Exposes your RAG search (`search_documents`) and internal business APIs so other agents, IDEs, or partner services can consume them over MCP. |
| **Node.js Chatbot $\rightarrow$ Your Own RAG / Internal APIs** | **Direct In-Process Calls** (not HTTP MCP loopback) | When your own Angular chatbot needs your local RAG or internal functions, call the underlying TypeScript service functions directly instead of making an HTTP loopback call to `/mcp`. |


#### Flow
How the Flow Works (Tools, MCP Client, and MCP Server)

In your setup, both RAG (useRagSearch) and product lookup (getProductDetail) are exposed as MCP tools.

1. Express Router (chat.routes.ts) → Chat Controller (chat.controller.ts)

POST /chat invokes chatController.respondToMessage (with .bind(chatController) keeping this bound to the class instance).

The controller initializes/gets the MCP client (mcpClientService.init()), reads the available MCP tools, and converts each MCP tool into a Gemini function declaration (name, description, parameters: tool.inputSchema).

2. Chat Controller → Gemini Service (gemini.service.ts)

Sends the user message (and conversation_id history) along with functionTools to Gemini.

Tool-call loop (inside geminiService.generateResponse): Instead of returning text immediately, Gemini can emit a function/tool call (for example, useRagSearch). Your geminiService catches that tool call, calls mcpClient.callTool({ name, arguments }), sends the tool's output back to Gemini as a function response, and repeats until Gemini produces a final text answer.

3. MCP Client → MCP Server (mcp.server.service.ts) → Tool Handlers (rag.tool.ts, product.tool.ts)

The MCP client sends a tools/call request over your configured transport to the McpServer singleton created in MCPServerService.

McpServer validates arguments against the tool's inputSchema and runs either registerRagTool (which calls geminiService.searchChunks) or registerProductTool (which queries [dummyjson.com/products/search](https://dummyjson.com/products/search)).