const fs = require('fs');
const { parseGIF, decompressFrames } = require('gifuct-js');

async function run() {
  try {
    console.log("Reading file...");
    const buf = fs.readFileSync('./src/assets/67fd76b0-1168-11ee-8e2f-3b0c2f76b26d_transparent.gif');
    console.log("File size:", buf.length);
    console.log("Parsing...");
    const gif = parseGIF(buf);
    console.log("Frames count:", gif.frames.length);
    console.log("Decompressing...");
    const frames = decompressFrames(gif, true);
    console.log("Success! Extracted", frames.length, "frames.");
    console.log("Frame 0 dims:", frames[0].dims);
  } catch (err) {
    console.error("Error:", err);
  }
}

run();
