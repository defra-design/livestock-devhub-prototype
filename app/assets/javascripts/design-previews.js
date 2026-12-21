document.querySelectorAll('.devhub-design-preview').forEach(function (frame) {
  let observer

  function resizePreview () {
    if (observer) observer.disconnect()

    const body = frame.contentDocument.body
    observer = new ResizeObserver(function () {
      const border = frame.offsetHeight - frame.clientHeight
      frame.style.height = Math.ceil(body.getBoundingClientRect().height + border) + 'px'
    })
    observer.observe(body)
  }

  frame.addEventListener('load', resizePreview)
  if (frame.contentDocument.readyState === 'complete' && frame.contentDocument.URL !== 'about:blank') {
    resizePreview()
  }
})
