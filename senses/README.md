# NeuroGenesis V10 · Learning from browser media

[Evaluation plan](PLAN.md) · [Media trials](results/media.json) · [Rendered gallery trials](results/rendered.json) · [V9 architecture](../cognition/README.md)

## Try it in two minutes

Run `npm start` at the repository root with Node 20 or later and open [the lab](http://127.0.0.1:8080/v10.html). For an offline copy, run `npm run v10:build` with Python 3.10 or later and open `out/NeuroGenesis-V10.html`. The local app includes both image encoders, example memories, eight test photographs and the V9 language and memory engine. There is no API key or model server.

1. Choose the first photo. Ask “What do you see?” and “Is it an animal?” Switch between MobileNet and Edges & colour to compare what the two encoders retrieve.
2. Drop a new picture into the lab. For a busy scene use **Select area** and drag over the object. Give it a short name, such as **lunet**, under **Teach or correct this sample**. You can also type “This is a lunet” in chat.
3. Enter “A lunet is a cat” and “A cat has whiskers”. Show the image again, then ask “Does it have whiskers?” Try another picture and check whether the name transfers. A simple class chain supplies inherited properties. It cannot verify whiskers visually from this lesson.
4. Use **Memory → Save checkpoint** to keep the session. **New empty session** clears the sensory examples and resets the V9 lab to its initial state. MobileNet retains its pretraining. Select the native encoder to run without it. Changes live in memory until you save.

## Browser lessons

| Input | How to observe it | What reaches the model |
| --- | --- | --- |
| Image or animation | Paste an image, drop a file or give a direct HTTPS media URL. | Decoded pixels. Some browsers can sample up to seven frames of animated GIF, WebP or AVIF. |
| Browser tab | Choose **Browser → Share tab** on a supported desktop browser. Pick a public tab and enable its audio if wanted. | Seven frames over about 2.2 seconds and sound when the browser provides it. **Keep sampling** repeats the process. Stop before teaching or discussing the last sample. |
| Page and layout | Load a companion snapshot, then select the viewport or a region. | A screenshot crop, its location, element tag, selected computed styles and associated text. A **Code** channel represents the element and style. |
| Multiple pictures | In **Page → Review pictures**, check proposed labels, correct mistakes and clear labels to skip items. Then choose **Learn labelled pictures**. | One visual example per reviewed crop. The proposal comes from a short caption. Labels never enter the visual feature vector. |
| Text | Select a paragraph or the whole page and click **Read simple sentences**. | V9 queues supported, declarative English sentences. Unknown constructions are skipped. Page text can be inaccurate. Check before reading. |
| Code and CSS | Paste a snippet or drop a source file. Use **Analyse as text** or **Render & observe**. | Hashed tokens and token pairs. A limited static HTML and CSS playground rasterises allowed markup. It drops scripts, event handlers and external resources. |
| Audio and video | Drop a short browser-decodable clip. Pick the channel to teach. | The middle sampled frame supplies appearance. Motion estimates the foreground centre relative to the corners. Sound uses ordered spectral features. Timbre uses an average spectrum. |

Try changing the background colour of the supplied card in **Code & CSS**. Select **Image** to compare the rendered results, or **Code** to teach a token pattern. For a real site with complex JavaScript and styling, let the browser render it before taking a snapshot. The lab does not execute arbitrary source or infer program behaviour.

### Install the optional Page Sample companion

Extract `out/NeuroGenesis-Page-Sample.zip` or use [extension](extension) from this checkout. In Chrome or Edge, open the extensions manager, enable developer mode and choose **Load unpacked**. Select the directory containing `manifest.json`. Open a public webpage, click the extension and choose **Preview this tab**. Check the preview, save the file and drop the resulting `.ngpage` into the lab.

The extension uses only `activeTab` and `scripting`. It takes a user-initiated snapshot of one view, including the host, up to 96 intersecting element boxes, associated text, captions and 13 style properties. Embedded frames appear as pixels only. Layout and screenshot capture are separate operations. Scrolling, occlusion or animation can misalign them. A partly visible element can still supply its full text. Pick a stable page without personal information. A visible password field blocks capture, but the screenshot can still include anything on screen. Review files before sharing.

The lab has no background crawler. It will neither scroll through sites nor teach itself from every caption. Loading a media URL contacts the target site and requires cross-origin access. If access is unavailable, use a permitted local file, screenshot or tab. None of the perception paths uploads captured media. Checkpoints hold derived features, labels, recent conversation, facts and V9 state. They can contain private information even though they exclude raw media. The native Lofi lobe restarts from its bundled image on restore.

## What learns

- The default encoder is a frozen ImageNet MobileNet V1 0.50 backbone. [The converter](lens.py) removes the classifier, folds normalisation into the convolution filters and quantises weights per output channel. [The browser runtime](../web/senses/vision.js) executes 27 convolution layers and pools to 512 numbers. The native alternative measures 416 colour, edge and local brightness features.
- [Sound](../web/senses/sound.js) uses mono 16 kHz samples, 28 mel bands, 20 ordered frames of 14 coefficients and constrained dynamic time warping. The built-in vocabulary covers yes, no, left and right. These are learned sound patterns. The lab cannot transcribe a conversation.
- [Associations](../web/senses/perception.js) stores up to 1,024 examples as quantised features. Teaching assigns a cue to an example and pairs it with a word through V9's simulated spiking population. Its fast and replayed pathways supply the label for each candidate. Search scores the nearest examples per recalled label. Muting both pathways removes all predictions. Conventional nearest-neighbour search still performs the similarity calculation.
- The selected prediction binds the current subject for V9. Image and sound cues can share a noun. You can teach each channel separately. Correction rewrites the association for the same packed sample. Similarity scores are uncalibrated. With just two animal labels, an unrelated image may still be assigned to one of them.
- File input is limited to 100 MiB for media, 16 MB for page samples and 300 kB for source. Video and sound analysis uses up to the first 12 seconds. The browser may decode more audio into memory. Use short clips. Unsupported codecs, protected videos or unavailable tab audio can leave one or both channels empty. A browser may throttle background work.

## Measured transfer

The original [plan](PLAN.md) fixed the split and example counts. Every row below reports the number correct. An abstention counts as a miss.

| Test input | Examples per label | Native edges and colour | Pretrained MobileNet |
| --- | ---: | ---: | ---: |
| Original pet images | 1 | 40/80 | 68/80 |
| Original pet images | 5 | 43/80 | 64/80 |
| Original pet images | 20 | 38/80 | 70/80 |
| Browser screenshot crops | 20 | 43/80 | 68/80 |

The first three rows use the same balanced 80 test photos and nested subsets of the original training split. One native one-shot query abstained. The last row is a secondary test with the same photos in eight Chromium galleries. CSS applied cropping and rounded corners. Every image was assigned an incorrect alt label. Only screenshot pixels and rectangle coordinates were sent to the encoder. The learner received no file names or captions. A label drawn inside the crop would be part of the pixels.

The sound path scored **49/64** on four words after 18 examples per word. Each of the 136 audio samples came from a distinct speaker ID. Silencing the population produced no guesses on any of the original visual or sound trials. These are small fixed tests, with no guarantee that the MobileNet pretraining data excluded these photographs. One example per species works here because the pretrained features already encode visual similarities. More examples did not consistently improve accuracy. The comparison gives no evidence of general reasoning, independent language acquisition or a fully biological vision system.

The browser test also taught opposite motions, then recognised a rightward target in a changed colour with a misleading file name. A separate page trial paired a novel visual label with a sentence and recovered its parent category. These are integration checks on specific fixtures. The popup test uses simulated extension APIs around an actual Chromium screenshot and layout. The stream test uses a generated canvas and audio stream, including track shutdown. The operating system's sharing dialog and installation into a personal desktop browser still need a manual check.

## Reproduce

Run from the project root. The application and Node tests have no npm dependencies. The media checks also need Playwright with Chromium, Python, curl and FFmpeg with VP8 and Opus. Allow roughly 1 GB of downloads for the photo and speech archives. Keep generated files under the ignored `out/` directory.

```sh
npm test
npm run v10:build
npm install --no-save --package-lock=false playwright
npx playwright install chromium
python senses/prepare.py
python senses/fixtures.py
node senses/extract.cjs
npm run v10:bench
node senses/rendered.cjs
npm run v10:browser
```

Use `CHROMIUM` to point Playwright at an existing executable. For the served version, start `npm start` separately and run `node senses/browser.cjs http://127.0.0.1:8080/v10.html`. The recorded run used Node 24.24, Playwright 1.62.1 and Chromium headless shell 131.0.6778.0. Different decoders or rasterisers can change features and JPEG bytes. By default evaluation compares with the committed outputs. Only pass `--write` to `senses/evaluate.cjs` or `senses/rendered.cjs` when deliberately regenerating the respective fixtures. Review changes before committing. Rebuilding the frozen weights is optional and requires NumPy and `python senses/lens.py`.

### Sources and next steps

[Oxford-IIIT Pet](https://www.robots.ox.ac.uk/~vgg/data/pets/) supplies the visual examples, [Speech Commands](https://storage.googleapis.com/download.tensorflow.org/data/mini_speech_commands.zip) supplies the sound examples and [TensorFlow MobileNet](https://storage.googleapis.com/tfjs-models/tfjs/mobilenet_v1_0.50_224/model.json) supplies the pretrained encoder. The standalone lab includes [credits and transformations](../web/senses/credits.json) and the [Apache licence](Apache-2.0.txt).

Next, test rejection of unrelated objects, compare many random one-shot pairs, hold out entire animal breeds and evaluate unseen sites. Measure whether a learned association survives conflicting caption evidence. Use synchronised clips to test whether a sound can identify an object after it disappears. These checks would help distinguish genuine transfer from similarity to a familiar photo.
