let engine
onmessage = ({ data }) => {
  if (data.module)
    engine = decoder(data.module, (msg) =>
      postMessage(
        msg,
        msg.lines.map((line) => line.buffer),
      ),
    )
  if (data.audio) engine.write(data.audio)
  if (data.finish) engine.finish()
}
