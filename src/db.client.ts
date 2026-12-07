import * as mongoose from 'mongoose';
import dns from 'node:dns';

class DBClient {

    private readonly MONGO_CLUSTER_USERNAME:string= process.env.MONGO_CLUSTER_USERNAME || "";
    private readonly MONGO_CLUSTER_PASSWORD:string=process.env.MONGO_CLUSTER_PASSWORD || "";
    private readonly MONGODB_CLUSTER_NAME:string= process.env.MONGODB_CLUSTER_NAME || "";

    uri:string = `mongodb+srv://${encodeURIComponent(this.MONGO_CLUSTER_USERNAME)}:${encodeURIComponent(this.MONGO_CLUSTER_PASSWORD)}@${encodeURIComponent(this.MONGODB_CLUSTER_NAME)}/`;
    // mongo atlas cluster connection url

    dbOptions = {
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 45000,
        autoIndex: true //tells mongoose to auto manage the id properties on the documents we create
    }

    async connect() {
        try {
            dns.setServers(['8.8.8.8', '1.1.1.1']); // Ensures Node uses the same DNS as your OS
            await mongoose.connect(this.uri, this.dbOptions);
        }
        catch (err) {
            console.log(err);
            throw err instanceof Error ? err : new Error(String(err));
        }
    }

    async disconnect() {
        try {
            await mongoose.disconnect();
        }
        catch (err) {
            throw err instanceof Error ? err : new Error(String(err));
        }


    }


}

export default new DBClient();

