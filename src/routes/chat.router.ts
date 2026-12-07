import express from 'express';
import chatController from '../controllers/chat.controller.ts';

const chatRouter = express.Router();

// bind is needed so that "this" is not undefined within the chat controller class
chatRouter.post('/chat', chatController.respondToMessage.bind(chatController))
    .get('/details', chatController.fetchChatDetails.bind(chatController))


export default chatRouter;