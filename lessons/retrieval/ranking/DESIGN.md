# Word search and second opinions

The traveller wants to take a bike on the night ferry. The guide uses both “bike” and “bicycles”. A reader who knows token vectors should be able to predict which answers a literal lookup misses, reproduce a term score and decide when another retrieval or scoring stage is worth its work.

1. Inspect word-to-document postings and combine them with any/all rules. Follow B and C, two passages with the same query terms, into BM25. Add repetitions to one passage, recompute the index statistics and isolate frequency saturation and length adjustment. Keep A visible as a missed synonym. The next lessons tackle finding dense neighbours without inspecting the whole collection.
2. Bring the same passages back after approximate search. Combine sparse and exact dense shortlists by one-based reciprocal ranks. Change the candidate window and the rank constant. Then inspect individual token matches, try a transparent pair-specific rule and test whether reranking can repair a missing candidate.

The guide texts, token features and relevance judgements are fictional. The token match model illustrates late interaction. A hand-written rule stands in for joint reasoning with no neural model or timing claims. The cost unit is a passage scored. Test independent document scans and hand calculations for BM25, rank fusion, MaxSim, ties and candidate retention.

Primary sources include Lucene PostingsEnum and BM25Similarity, Cormack et al. 2009, Elasticsearch reciprocal rank fusion, ColBERT, Nogueira and Cho’s BERT passage reranker, and the Sentence Transformers retrieve-and-rerank documentation. Links appear in each lesson.
