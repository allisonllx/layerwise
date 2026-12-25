# Retrieval and search

Can you take a bike on the night ferry? Entry A of a fictional harbour guide says “Bicycles ride the evening boat. Reserve a rack.” None of the query words appear in the answer. Follow this search through [nine lessons and 22 chapters](../../lib/retrieval-catalog.ts), then change the search plan in the laboratory.

## Experiments and sources

1. **From text to vectors** · `/retrieval/vectors#pooling`

   Compare mean, max and a toy attention read inspired by CLS pooling. Under mean pooling, “night ferry bike” becomes (⅓, ⅓, ⅓, 0). B gets the same vector because the dictionary drops “no”. Compare dot product, cosine and distance, then scan every entry. The three nearest are B, C and A. See [Sentence-BERT](https://arxiv.org/abs/1908.10084) and [Faiss metrics](https://github.com/facebookresearch/faiss/wiki/MetricType-and-distances).

2. **Learning to retrieve** · `/retrieval/contrastive#pairs`

   Train query vectors against frozen passages. Each positive doubles as a negative for the other queries. With one rival N, the query gradient is P(N) × (N − A) / temperature. Compare an easy negative, a mined rival and a valid answer mistakenly treated as a negative. See [DPR](https://arxiv.org/abs/2004.04906), [ANCE](https://arxiv.org/abs/2007.00808) and [RocketQA](https://arxiv.org/abs/2010.08191).

3. **Searching by word** · `/retrieval/lexical#bm25`

   Intersect the posting lists for all three words. Both B and C survive, though C describes parking. Add “bike” to C and inspect BM25 saturation and length correction. At k₁ = 0, each present query term contributes its rarity once. The example includes the conventional k₁ + 1 multiplier omitted by [Lucene’s implementation](https://github.com/apache/lucene/blob/releases/lucene/9.12.2/lucene/core/src/java/org/apache/lucene/search/similarities/BM25Similarity.java).

4. **Navigating an index** · `/retrieval/graph#traversal`

   Build a two-layer HNSW graph, then search for “night bus”. Breadth three misses all three exact neighbours. A fourth slot keeps I long enough to reach K. Fixed insertion order, deterministic layer membership and simple nearest-neighbour selection make each replay reproducible. See [HNSW algorithms 1–3 and 5](https://arxiv.org/abs/1603.09320) and [hnswlib parameters](https://github.com/nmslib/hnswlib/blob/master/ALGO_PARAMS.md).

5. **Clusters and codes** · `/retrieval/partitions#compression`

   Train four k-means centres. Opening every inverted list recovers the exact scan with four additional centre comparisons. Separately, product quantisation gives each half-vector a code. Two centres per half cost 32 bytes for float32 codebooks and 12 bytes for byte-aligned codes, compared with 192 bytes for the original vectors. A and D now share a code. See [Faiss clustering](https://faiss.ai/cpp_api/struct/structfaiss_1_1Clustering.html) and [product quantisation](https://faiss.ai/cpp_api/struct/structfaiss_1_1ProductQuantizer.html).

6. **Combining signals** · `/retrieval/ranking#fusion`

   Fuse five results per list. J earns 1/65 + 1/64, beating A’s single 1/63 vote. A enters the reranker only when the pair budget reaches four. Inspect token matches and the hand-written clue bonus. Compare [reciprocal rank fusion](https://cormack.uwaterloo.ca/cormacksigir09-rrf.pdf), [ColBERT late interaction](https://arxiv.org/abs/2004.12832) and [BERT pair scoring](https://arxiv.org/abs/1901.04085).

7. **Choosing evidence** · `/retrieval/evidence#chunks`

   Filtering the first two matches to North leaves only C. Filtering first returns C and A. Split an expanded A into two-sentence chunks. One sentence of overlap places permission and booking together. Compare retrieving one sentence with returning its whole parent guide. See [Azure filters](https://learn.microsoft.com/en-us/azure/search/vector-search-filters), [Bedrock hierarchical chunking](https://docs.aws.amazon.com/bedrock/latest/userguide/kb-chunking.html) and [late chunking](https://arxiv.org/abs/2409.04701).

8. **Measuring retrieval** · `/retrieval/measures#gain`

   For grades A = 3, B = 2 and C = 0, both B A C and A B C achieve recall and reciprocal rank of 1 at cutoff three. Moving A first raises discounted gain from 3 + 7/log₂(3) to 7 + 3/log₂(3). Normalise by the ideal gain. Then check each scripted answer for truth, support and coverage. See [TensorFlow Ranking](https://www.tensorflow.org/ranking/api_docs/python/tfr/keras/metrics/NDCGMetric), [RAG](https://arxiv.org/abs/2005.11401) and [RAGChecker](https://arxiv.org/abs/2408.08067).

9. **Retrieval laboratory** · `/retrieval/lab#trace`

   Start with dense search and two candidates. Raise the limit to three so the reranker can promote A. Compare [Faiss-style index choices](https://github.com/facebookresearch/faiss/wiki/Faiss-indexes) on the same three queries, keeping the candidate budget, optional [rank fusion](https://www.elastic.co/docs/reference/elasticsearch/rest-apis/reciprocal-rank-fusion) and reranking rule fixed. Check exact-neighbour agreement, candidate recall and final top-two relevance independently. [BEIR](https://arxiv.org/abs/2104.08663) illustrates broader evaluation across datasets.

## What the examples measure

The [shared corpus](../../lessons/retrieval/corpus.ts) contains 12 fictional entries. Four hand-assigned coordinates represent boat, bike, night and price. Search uses body text only. Training updates stay local to the exercise. Only three preset queries have synthetic relevance grades. A custom query with a zero vector skips dense search.

The browser runs the algorithms locally. Distances, posting entries and scored pairs count different kinds of work. The separate exhaustive reference scan is excluded from the candidate search cost. Storage examples omit metadata and runtime overhead. The track makes no claims about latency, production recall or model quality. No embedding service, trained cross-encoder, generator or automated judge runs here.

## Local review

From the repository root, use Node.js 22.13 or newer and npm.

```sh
cd prototype
npm ci
node --experimental-strip-types --test lessons/retrieval/*/test.mjs
npm test
npm run lint
node_modules/.bin/tsc --noEmit --incremental false
npm run build
npm start
```

Open [the first lesson](http://localhost:3000/retrieval/vectors) or [the comparison lab](http://localhost:3000/retrieval/lab#compare). For live editing use `npm run dev` in place of the build and start commands.
