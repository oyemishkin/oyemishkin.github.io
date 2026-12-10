(() => {
  const dataDirectory = new URL("data/", document.currentScript.src);
  const dataUrl = (file) => new URL(file, dataDirectory);

  async function loadJson(file) {
    const response = await fetch(dataUrl(file));
    if (!response.ok) throw new Error(`Could not load ${file}`);
    return response.json();
  }

  function setText(selector, value) {
    if (typeof value !== "string") return;
    document.querySelectorAll(selector).forEach((element) => {
      element.textContent = value;
    });
  }

  function appendHighlightedText(element, value, highlight) {
    const text = typeof value === "string" ? value : "";
    const phrase = typeof highlight === "string" ? highlight.trim() : "";
    const start = phrase ? text.toLocaleLowerCase().indexOf(phrase.toLocaleLowerCase()) : -1;
    if (start < 0) {
      element.textContent = text;
      return;
    }
    const accent = document.createElement("span");
    accent.className = "content-accent";
    accent.textContent = text.slice(start, start + phrase.length);
    element.replaceChildren(
      document.createTextNode(text.slice(0, start)),
      accent,
      document.createTextNode(text.slice(start + phrase.length)),
    );
  }

  function setHighlightedText(selector, value, highlight) {
    document.querySelectorAll(selector).forEach((element) => appendHighlightedText(element, value, highlight));
  }

  function renderNotes(notes) {
    const list = document.querySelector("[data-notes]");
    if (!list || !Array.isArray(notes)) return;
    const fragment = document.createDocumentFragment();
    notes.forEach((note) => {
      if (!note || typeof note.title !== "string") return;
      const item = document.createElement("li");
      appendHighlightedText(item, note.title, note.highlight);
      if (Array.isArray(note.details) && note.details.length) {
        const details = document.createElement("ul");
        note.details.forEach((detail) => {
          if (typeof detail !== "string") return;
          const subitem = document.createElement("li");
          subitem.textContent = detail;
          details.append(subitem);
        });
        item.append(details);
      }
      fragment.append(item);
    });
    list.replaceChildren(fragment);
  }

  function renderBooks(books) {
    const list = document.querySelector("[data-books]");
    if (!list || !Array.isArray(books)) return;
    const fragment = document.createDocumentFragment();
    books.forEach((book, index) => {
      if (!book || typeof book.title !== "string") return;
      const entry = document.createElement("article");
      entry.className = "book-entry";
      const label = document.createElement("p");
      label.className = "book-index";
      label.textContent = `${String(index + 1).padStart(2, "0")} / READING`;
      const copy = document.createElement("div");
      const title = document.createElement("h2");
      appendHighlightedText(title, book.title, book.highlight);
      copy.append(title);
      if (book.author) {
        const author = document.createElement("p");
        author.className = "book-author";
        author.textContent = book.author;
        copy.append(author);
      }
      if (book.summary) {
        const summary = document.createElement("p");
        summary.className = "book-description";
        appendHighlightedText(summary, book.summary, book.highlight);
        copy.append(summary);
      }
      entry.append(label, copy);
      fragment.append(entry);
    });
    list.replaceChildren(fragment);
  }

  function renderPosts(posts) {
    const list = document.querySelector("[data-posts]");
    if (!list || !Array.isArray(posts)) return;
    const visiblePosts = posts.filter((post) => post && post.published !== false && typeof post.title === "string");
    const emptyState = document.querySelector("[data-posts-empty]");
    if (!visiblePosts.length) return;
    emptyState?.setAttribute("hidden", "");
    const fragment = document.createDocumentFragment();
    visiblePosts.slice().sort((a, b) => String(b.date || "").localeCompare(String(a.date || ""))).forEach((post, index) => {
      const entry = document.createElement("article");
      entry.className = "post-entry";
      const meta = document.createElement("p");
      meta.className = "post-index";
      meta.textContent = post.date ? new Date(`${post.date}T00:00:00`).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" }) : `POST ${String(index + 1).padStart(2, "0")}`;
      const title = document.createElement("h2");
      appendHighlightedText(title, post.title, post.highlight);
      entry.append(meta, title);
      if (post.summary) {
        const summary = document.createElement("p");
        summary.className = "post-summary";
        appendHighlightedText(summary, post.summary, post.highlight);
        entry.append(summary);
      }
      if (post.body) {
        String(post.body).split(/\n\s*\n/).forEach((paragraph) => {
          if (!paragraph.trim()) return;
          const body = document.createElement("p");
          body.className = "post-body";
          appendHighlightedText(body, paragraph.trim(), post.highlight);
          entry.append(body);
        });
      }
      fragment.append(entry);
    });
    list.replaceChildren(fragment);
  }

  async function init() {
    const path = location.pathname;
    try {
      const site = await loadJson("site.json");
      setText("[data-site-name]", site.displayName);
      setHighlightedText("[data-site-bio]", site.bio, site.bioHighlight);
      setHighlightedText("[data-site-about]", site.about, site.aboutHighlight);
      setText("[data-site-caption]", site.photoCaption);
      setText("[data-notes-heading]", site.notesHeading);
      const photo = document.querySelector("[data-site-photo]");
      if (photo && site.photo) photo.src = site.photo;
      if (photo && site.photoAlt) photo.alt = site.photoAlt;
      document.querySelectorAll("[data-site-name]").forEach((element) => element.setAttribute("data-text", site.displayName));
      if (site.displayName) {
        document.title = path.endsWith("/books.html") ? `Books — ${site.displayName}`
          : path.endsWith("/posts.html") ? `Posts — ${site.displayName}`
          : site.displayName;
      }
      document.querySelectorAll('[data-site-link="email"]').forEach((link) => { link.href = `mailto:${site.email || ""}`; });
      document.querySelectorAll('[data-site-link="linkedin"]').forEach((link) => { if (site.linkedin) link.href = site.linkedin; });
      document.querySelectorAll('[data-site-link="github"]').forEach((link) => { if (site.github) link.href = site.github; });
      renderNotes(site.notes);
    } catch (_) {
      // Static fallback text remains available when viewing the files directly.
    }
    if (path.endsWith("/books.html")) {
      try { renderBooks(await loadJson("books.json")); } catch (_) { /* Keep the built-in preview content. */ }
      return;
    }
    if (path.endsWith("/posts.html")) {
      try { renderPosts(await loadJson("posts.json")); } catch (_) { /* Keep the built-in empty state. */ }
      return;
    }
  }

  init();
})();
