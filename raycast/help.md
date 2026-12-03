# Connect Your API

Any OpenAI-compatible API works.

1. **API Base URL**: include the version path.
   - OpenAI: `https://api.openai.com/v1`
   - Anthropic: `https://api.anthropic.com/v1`
   - OpenRouter: `https://openrouter.ai/api/v1`
   - Local llama-server: `http://localhost:8080/v1`
2. **API Key**: create one in your provider's console. Leave it empty if your server does not need a key.
3. **Model**: enter the model ID exactly as the API expects it.

A 404 error usually means that the version path is missing or the model ID is wrong.
