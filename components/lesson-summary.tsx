const summaries = {
  transformer: {
    title: 'A transformer builds context for each token.',
    text: 'Tokens begin as lists of numbers. Attention gathers information from other positions, and further layers transform it. In this lesson, the resulting representation produces scores for the next token.',
    stages: ['Tokens → numbers', 'Attention → context', 'Transform the representation', 'Score the next token'],
    scope: 'Next-token prediction is one use of transformers. This lesson uses simplified word tokens and untrained weights.',
  },
  cnn: {
    title: 'A CNN turns local patterns into useful features.',
    text: 'Convolution applies the same filters across an image to create feature maps. ReLU keeps positive responses, and pooling reduces each map. Our classifier combines those features into class scores and probabilities.',
    stages: ['Pixels', 'Convolution + ReLU', 'Pool + flatten', 'Class scores → probabilities'],
    scope: 'Classification is one use of CNNs. Other output layers can locate objects or label individual pixels. Our class scores come from illustrative, untrained weights.',
  },
  clip: {
    title: 'CLIP learns a shared way to compare images and text.',
    text: 'Two encoders turn images and text into vectors. Contrastive learning rewards matching pairs over mismatched pairs: the loss guides updates to both encoders. At inference, similarity scores help choose a caption without updating the weights.',
    stages: ['Image + caption pairs', 'Two encoders → vectors', 'Compare pairs → loss → update', 'Use similarity to match'],
    scope: 'CLIP matches representations; it does not generate a caption here. Our small encoders start with supplied features rather than raw images and text.',
  },
  diffusion: {
    title: 'A diffusion model learns to denoise, then uses that skill to generate.',
    text: 'During training, we add known noise to images. The U-Net predicts that noise, and the prediction error guides weight updates. During generation, the sampler repeatedly uses the trained U-Net to turn random noise into a sample; the weights stay fixed.',
    stages: ['Image + known noise', 'Predict noise → loss → update', 'Start from fresh noise', 'Repeated reverse steps → sample'],
    scope: 'This is an unconditional DDPM: no particular digit is requested. Completing sampling does not guarantee a recognisable result.',
  },
  mamba: {
    title: 'Mamba carries a state that changes with the input.',
    text: 'A state is a numerical memory carried through a sequence. Mamba makes parts of its state update depend on the current input, allowing it to retain some information and replace other information. It reads from that state to produce an output at each position.',
    stages: ['Read an input', 'Choose how to update', 'Carry the new state', 'Read an output'],
    scope: 'Our starred-letter rule illustrates selection; real Mamba learns numerical updates. Language modelling is one use, and its states are not literal letter slots.',
  },
};

export default function LessonSummary({ lesson }: { lesson: keyof typeof summaries }) {
  const summary = summaries[lesson];
  return <section className="lesson-summary" aria-label="Put it together">
    <span className="section-label">PUT IT TOGETHER</span>
    <h2>{summary.title}</h2>
    <p>{summary.text}</p>
    <ol aria-label="The whole journey">{summary.stages.map((stage, index) => <li key={stage}><span>{index + 1}</span>{stage}</li>)}</ol>
    <p className="lesson-summary-scope">{summary.scope}</p>
  </section>;
}
