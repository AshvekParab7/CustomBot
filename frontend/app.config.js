import 'dotenv/config';

export default {
  expo: {
    name: "frontend",
    slug: "frontend",
    extra: {
      GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    },
  },
};