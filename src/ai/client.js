const OpenAI = require('openai');
const Anthropic = require('@anthropic-ai/sdk');
const { logger } = require('../config');

class AIClient {
  constructor(config) {
    this.config = config;
    this.provider = config.provider;
    this.clients = {};
    this.initClients();
  }

  // 初始化所有AI客户端
  initClients() {
    // OpenAI客户端
    if (this.config.openai.apiKey) {
      this.clients.openai = new OpenAI({
        apiKey: this.config.openai.apiKey,
        baseURL: this.config.openai.baseUrl
      });
    }

    // Anthropic客户端
    if (this.config.anthropic.apiKey) {
      this.clients.anthropic = new Anthropic({
        apiKey: this.config.anthropic.apiKey
      });
    }

    // Ollama使用OpenAI兼容接口
    if (this.config.ollama.host) {
      this.clients.ollama = new OpenAI({
        baseURL: `${this.config.ollama.host}/v1`,
        apiKey: 'ollama' // Ollama不需要API Key
      });
    }

    logger.info(`AI客户端初始化完成，当前提供商: ${this.provider}`);
  }

  // 调用OpenAI
  async callOpenAI(messages, systemPrompt) {
    const client = this.clients.openai;
    const model = this.config.openai.model;

    try {
      const response = await client.chat.completions.create({
        model: model,
        messages: [
          { role: 'system', content: systemPrompt },
          ...messages
        ],
        max_tokens: 4096,
        timeout: this.config.timeout
      });

      return response.choices[0]?.message?.content || '';
    } catch (error) {
      logger.error(`OpenAI调用失败: ${error.message}`);
      throw error;
    }
  }

  // 调用Anthropic
  async callAnthropic(messages, systemPrompt) {
    const client = this.clients.anthropic;
    const model = this.config.anthropic.model;

    try {
      const response = await client.messages.create({
        model: model,
        max_tokens: 4096,
        system: systemPrompt,
        messages: messages.map(m => ({
          role: m.role,
          content: m.content
        }))
      });

      return response.content[0]?.text || '';
    } catch (error) {
      logger.error(`Anthropic调用失败: ${error.message}`);
      throw error;
    }
  }

  // 调用Ollama
  async callOllama(messages, systemPrompt) {
    const client = this.clients.ollama;
    const model = this.config.ollama.model;

    try {
      const response = await client.chat.completions.create({
        model: model,
        messages: [
          { role: 'system', content: systemPrompt },
          ...messages
        ],
        max_tokens: 4096,
        timeout: this.config.timeout
      });

      return response.choices[0]?.message?.content || '';
    } catch (error) {
      logger.error(`Ollama调用失败: ${error.message}`);
      throw error;
    }
  }

  // 统一调用接口
  async chat(messages, systemPrompt) {
    const providers = {
      openai: () => this.callOpenAI(messages, systemPrompt),
      anthropic: () => this.callAnthropic(messages, systemPrompt),
      ollama: () => this.callOllama(messages, systemPrompt)
    };

    if (!providers[this.provider]) {
      throw new Error(`不支持的AI提供商: ${this.provider}`);
    }

    try {
      logger.info(`调用AI: ${this.provider}`);
      const result = await providers[this.provider]();
      logger.info(`AI响应成功，长度: ${result.length}字符`);
      return result;
    } catch (error) {
      logger.error(`AI调用失败: ${error.message}`);
      throw error;
    }
  }

  // 切换提供商
  switchProvider(newProvider) {
    if (!['openai', 'anthropic', 'ollama'].includes(newProvider)) {
      throw new Error(`不支持的提供商: ${newProvider}`);
    }
    this.provider = newProvider;
    logger.info(`切换AI提供商: ${newProvider}`);
  }
}

module.exports = AIClient;