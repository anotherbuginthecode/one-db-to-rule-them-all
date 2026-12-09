import type { FeatureExtractionPipelineType } from "@huggingface/transformers";
import { Embeddings, type EmbeddingsInterface } from "@langchain/core/embeddings";
import { chunkArray } from "@langchain/core/utils/chunk_array";

export interface EmbeddingProvider extends EmbeddingsInterface {
  countTokens(text: string): number;
}

export const EMBEDDING_DIMENSIONS = 384;
export const MAX_INPUT_TOKENS = 256;

const model = "Xenova/all-MiniLM-L6-v2";
const revision = "751bff37182d3f1213fa05d7196b954e230abad9";

class MiniLmEmbeddings extends Embeddings implements EmbeddingProvider {
  constructor(private readonly extract: FeatureExtractionPipelineType) {
    super({ maxRetries: 0 });
  }

  countTokens(text: string): number {
    return this.extract.tokenizer.encode(text, { add_special_tokens: true }).length;
  }

  async embedDocuments(texts: string[]): Promise<number[][]> {
    const embeddings: number[][] = [];
    for (const batch of chunkArray(texts, 16)) {
      const { data, dims } = await this.caller.call(() =>
        this.extract(batch, { pooling: "mean", normalize: true }),
      );
      if (!(data instanceof Float32Array) || dims.length !== 2 ||
          dims[0] !== batch.length || dims[1] !== EMBEDDING_DIMENSIONS) {
        throw new Error(`Expected one ${EMBEDDING_DIMENSIONS}-dimensional embedding per text`);
      }

      for (let start = 0; start < data.length; start += EMBEDDING_DIMENSIONS) {
        embeddings.push(Array.from(data.subarray(start, start + EMBEDDING_DIMENSIONS)));
      }
    }
    return embeddings;
  }

  async embedQuery(text: string): Promise<number[]> {
    const [embedding] = await this.embedDocuments([text]);
    return embedding;
  }
}

export async function createEmbeddingProvider(): Promise<EmbeddingProvider> {
  const { pipeline } = await import("@huggingface/transformers");
  const extract = await pipeline("feature-extraction", model, { revision, dtype: "fp32" });
  return new MiniLmEmbeddings(extract);
}
