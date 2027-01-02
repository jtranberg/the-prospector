// Keep the local cover and standard YouTube link until the reader chooses to play.
document.querySelectorAll("a[data-embed]").forEach((link) => {
  link.addEventListener("click", (event) => {
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const frame = document.createElement("iframe");
    frame.src = link.dataset.embed + "?autoplay=1&playsinline=1";
    frame.title = link.getAttribute("aria-label");
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
    frame.allowFullscreen = true;
    frame.className = link.dataset.orientation === "portrait" ? "player player--portrait" : "player";
    link.replaceWith(frame);
    frame.focus();
  });
});
