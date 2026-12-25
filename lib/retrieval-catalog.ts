export const retrieval = [
  {
    id: 'vectors',
    title: 'From text to vectors',
    question: 'How can “ferry” find a passage that says “boat”?',
    description:
      'Build a sentence vector, choose a similarity score and check every entry in a harbour guide.',
    keywords:
      'embedding models mean CLS max pooling dot product cosine similarity euclidean vector database nearest neighbour KNN',
    concepts: [
      ['Pooling', 'pooling'],
      ['Similarity', 'geometry'],
      ['Exact search', 'exact'],
    ],
  },
  {
    id: 'contrastive',
    title: 'Learning to retrieve',
    question: 'Which examples teach a search model the most?',
    description:
      'Move a query toward the right passage and watch a difficult negative change the update.',
    keywords:
      'contrastive learning positive pair embeddings gradient hard negative mining InfoNCE false negatives',
    concepts: [
      ['In-batch negatives', 'pairs'],
      ['Hard negatives', 'mining'],
    ],
  },
  {
    id: 'lexical',
    title: 'Searching by word',
    question: 'What if the exact wording matters?',
    description:
      'Read posting lists and find out why repeating a query term eventually buys very little.',
    keywords:
      'sparse retrieval lexical inverted index search engines BM25 IDF keyword',
    concepts: [
      ['Inverted lists', 'postings'],
      ['BM25', 'bm25'],
    ],
  },
  {
    id: 'graph',
    title: 'Navigating an index',
    question: 'Can we find neighbours without visiting every point?',
    description:
      'Insert entries into an HNSW graph, follow its links and catch a search that stops too soon.',
    keywords:
      'HNSW graph approximate nearest neighbor ANN efSearch efConstruction vector database',
    concepts: [
      ['Building HNSW', 'construction'],
      ['Graph search', 'traversal'],
    ],
  },
  {
    id: 'partitions',
    title: 'Clusters and codes',
    question: 'Which vectors can we skip or compress?',
    description:
      'Train a coarse index, open more lists and replace vector fragments with short codes.',
    keywords:
      'IVF k-means probes product quantisation quantization vector compression error ANN',
    concepts: [
      ['Clustering', 'clusters'],
      ['IVF search', 'probes'],
      ['Product quantisation', 'compression'],
    ],
  },
  {
    id: 'ranking',
    title: 'Combining signals',
    question: 'Can two searches fix each other’s mistakes?',
    description:
      'Fuse word and vector results. Spend more work on the best candidates and see which ones never get a chance.',
    keywords:
      'hybrid reciprocal rank fusion RRF ColBERT MaxSim bi-encoder cross-encoder reranking',
    concepts: [
      ['Rank fusion', 'fusion'],
      ['Reranking', 'reranking'],
    ],
  },
  {
    id: 'evidence',
    title: 'Choosing evidence',
    question: 'Which part of a document should reach the reader?',
    description:
      'Restrict results to one terminal, split a guide into passages and recover a rule across a boundary.',
    keywords:
      'metadata filtering prefiltering postfiltering document chunking overlap hierarchical retrieval RAG parent child',
    concepts: [
      ['Metadata filters', 'filters'],
      ['Chunk boundaries', 'chunks'],
      ['Parent retrieval', 'parents'],
    ],
  },
  {
    id: 'measures',
    title: 'Measuring retrieval',
    question: 'What counts as a good result?',
    description:
      'Distinguish a missing document from a badly ranked one, then check whether the answer follows from the evidence.',
    keywords:
      'relevance judgements evaluation Recall@K MRR reciprocal rank NDCG graded relevance retrieval augmented generation RAG citation groundedness',
    concepts: [
      ['Recall and MRR', 'recall'],
      ['NDCG', 'gain'],
      ['RAG evaluation', 'support'],
    ],
  },
  {
    id: 'lab',
    title: 'Retrieval laboratory',
    question: 'Where did the right answer disappear?',
    description:
      'Trace text through the index and reranker. Compare a faster search plan with an exhaustive baseline on the same queries.',
    keywords:
      'retrieval lab vector database HNSW IVF BM25 hybrid reranking RAG candidate budget exact approximate accuracy latency trade-offs',
    concepts: [
      ['Follow a query', 'trace'],
      ['Compare strategies', 'compare'],
    ],
  },
] as const;
export type RetrievalSlug = (typeof retrieval)[number]['id'];
