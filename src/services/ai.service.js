const OpenAI = require('openai');

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});


const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

exports.generateAIResponse = async ({ prompt, context = [] }) => {
  const input = [
    {
      role: "system",
      content: "You are a helpful AI assistant inside a chat application.",
    },
    ...context,
    {
      role: "user",
      content: prompt,
    },
  ];

  const response = await client.responses.create({
    model: process.env.AI_MODEL || "gpt-4.1-mini",
    input,
    max_output_tokens: 300,
  });

  return response.output_text;
};
