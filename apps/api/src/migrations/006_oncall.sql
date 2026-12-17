-- Team members' Telegram chats that receive production alerts from the AI on-call responder.
CREATE TABLE IF NOT EXISTS oncall_subscriber (
  chat_id BIGINT PRIMARY KEY,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
