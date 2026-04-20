"use strict";
var __importDefault =
  (this && this.__importDefault) ||
  function (mod) {
    return mod && mod.__esModule ? mod : { default: mod };
  };
Object.defineProperty(exports, "__esModule", { value: true });
exports.handleMessage = void 0;
const messages_1 = require("@langchain/core/messages");
const webSearchAgent_1 = __importDefault(require("../agents/webSearchAgent"));
const db_1 = __importDefault(require("../db"));
const schema_1 = require("../db/schema");
const drizzle_orm_1 = require("drizzle-orm");
const crypto_1 = __importDefault(require("crypto"));
const motifer_1 = require("motifer");
const logger = motifer_1.Logger.getLogger(__filename);
const zendesk_1 = require("../utils/zendesk");
const config_1 = __importDefault(require("config"));
const urlEndpoint = (uid) => {
  if (
    global.agentOauthData &&
    global.agentOauthData[uid] &&
    global.agentOauthData[uid]["endpoint"]
  ) {
    return global.agentOauthData[uid]["endpoint"];
  }
  return config_1.default.get("api.endpoint");
};
const axios_1 = __importDefault(require("axios"));
const searchHandlers = {
  webSearch: webSearchAgent_1.default,
};
const handleEmitterEvents = (emitter, ws, messageId, chatId) => {
  let recievedMessage = "";
  let sources = [];
  emitter.on("data", (data) => {
    const parsedData = JSON.parse(data);
    if (parsedData.type === "response") {
      ws.send(
        JSON.stringify({
          type: "message",
          data: parsedData.data,
          messageId: messageId,
          queryType: parsedData.query_type,
        }),
      );
      recievedMessage += parsedData.data;
    } else if (parsedData.type === "sources") {
      ws.send(
        JSON.stringify({
          type: "sources",
          data: parsedData.data,
          messageId: messageId,
        }),
      );
      sources = parsedData.data;
    }
  });
  emitter.on("end", async () => {
    ws.send(JSON.stringify({ type: "messageEnd", messageId: messageId }));
  });

  emitter.on("error", (data) => {
    const parsedData = JSON.parse(data);
    ws.send(
      JSON.stringify({
        type: "error",
        data: parsedData.data,
        key: "CHAIN_ERROR",
      }),
    );
  });
};

const handleMessage = async (message, ws, llm, embeddings) => {
  try {
    const parsedWSMessage = JSON.parse(message);
    const parsedMessage = parsedWSMessage.message;
    let messageLocale = "en";
    // if(parsedWSMessage.uid === '23960711-ef50-4079-96a9-1cf7dfa6584d') {
    if (parsedWSMessage && parsedWSMessage.locale) {
      messageLocale = parsedWSMessage.locale || "en";
    }
    // }
    const id = crypto_1.default.randomBytes(7).toString("hex");
    if (!parsedMessage.content)
      return ws.send(
        JSON.stringify({
          type: "error",
          data: "Invalid message format",
          key: "INVALID_FORMAT",
        }),
      );
    const historyEntries = Array.isArray(parsedWSMessage.history)
      ? parsedWSMessage.history.slice(-2)
      : [];
    const history = historyEntries.map((msg) => {
      if (msg[0] === "human") {
        return new messages_1.HumanMessage({
          content: msg[1],
        });
      } else {
        return new messages_1.AIMessage({
          content: msg[1],
        });
      }
    });
    if (parsedWSMessage.liveAgentFlowEnabled && !parsedWSMessage.endLiveAgent) {
      logger.info(
        ">>>>parsedWSMessage.liveAgentFlowEnabled",
        parsedWSMessage.liveAgentFlowEnabled,
      );
      const params = {
        conversationId: parsedWSMessage.liveAgentData.conversationId,
        message: parsedWSMessage.query,
        userId: parsedWSMessage.liveAgentData.userId,
      };
      const messageDetails = await (0, zendesk_1.postConversationMessage)(
        params,
        parsedWSMessage.uid,
      );
      if (!messageDetails.status) {
        return ws.send(
          JSON.stringify({
            type: "user_to_agent_zendesk",
            data: "message failed to deliver",
            status: messageDetails.status,
          }),
        );
      }
      return ws.send(
        JSON.stringify({
          type: "user_to_agent_zendesk",
          data: "message sent",
          status: messageDetails.status,
        }),
      );
    }
    if (parsedWSMessage.endLiveAgent && parsedWSMessage.endLiveAgent === true) {
      const paramsForEndChat = {
        conversationId: parsedWSMessage.liveAgentData.conversationId,
      };
      const endChatDetails = await (0, zendesk_1.endLiveAgentChat)(
        paramsForEndChat,
        parsedWSMessage.uid,
      );
      if (!endChatDetails.status) {
        return ws.send(
          JSON.stringify({
            type: "end_live_agent_chat_zendesk",
            data: "Chat Ended",
            status: true,
          }),
        );
      }
      return ws.send(
        JSON.stringify({
          type: "end_live_agent_chat_zendesk",
          data: "Chat Ended",
          status: true,
        }),
      );
    }
    if (parsedWSMessage.type === "message") {
      const handler = searchHandlers[parsedWSMessage.focusMode];
      if (handler) {
        const emitter = await handler(
          parsedMessage.content,
          history,
          llm,
          embeddings,
          parsedWSMessage.message.chatId,
        );
        handleEmitterEvents(emitter, ws, id, parsedMessage.chatId);
        const chat = await db_1.default.query.chats.findFirst({
          where: (0, drizzle_orm_1.eq)(schema_1.chats.id, parsedMessage.chatId),
        });
        if (!chat) {
          await db_1.default
            .insert(schema_1.chats)
            .values({
              id: parsedMessage.chatId,
              title: parsedMessage.content,
              createdAt: new Date().toString(),
              focusMode: parsedWSMessage.focusMode,
            })
            .execute();
        }
        await db_1.default
          .insert(schema_1.messages)
          .values({
            content: parsedMessage.content,
            chatId: parsedMessage.chatId,
            messageId: id,
            role: "user",
            metadata: JSON.stringify({
              createdAt: new Date(),
            }),
          })
          .execute();
      } else {
        ws.send(
          JSON.stringify({
            type: "error",
            data: "Invalid focus mode",
            key: "INVALID_FOCUS_MODE",
          }),
        );
      }
    }
  } catch (err) {
    ws.send(
      JSON.stringify({
        type: "error",
        data: "Invalid message format",
        key: "INVALID_FORMAT",
      }),
    );
    logger.error(`Failed to handle message: ${err}`);
  }
};

exports.handleMessage = handleMessage;
