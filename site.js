(() => {
  const scriptUrl = document.currentScript.src;
  const dataDirectory = new URL("data/", scriptUrl);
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

  function slugify(value) {
    return String(value).normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase()
      .replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  }

  function bookTags(book) {
    const raw = Array.isArray(book.tags) ? book.tags : typeof book.tags === "string" ? book.tags.split(",") : [];
    return raw.map((tag) => String(tag).trim()).filter(Boolean);
  }

  function bookRating(value) {
    const number = typeof value === "number" ? value : parseFloat(value);
    if (!Number.isFinite(number) || number < 1) return 0;
    return Math.min(5, Math.round(number));
  }

  // Cover = the book's "cover" field if set, otherwise covers/<title-slug>.jpg.
  function coverUrl(book) {
    const path = typeof book.cover === "string" && book.cover.trim() ? book.cover.trim() : `covers/${slugify(book.title)}.jpg`;
    return new URL(path, scriptUrl).href;
  }

  function buildCover(book, number) {
    const cover = document.createElement("div");
    cover.className = "book-cover";
    const tile = document.createElement("div");
    tile.className = "cover-tile";
    tile.setAttribute("aria-hidden", "true");
    const label = document.createElement("span");
    label.className = "cover-tile-label";
    label.textContent = `NO COVER / ${number}`;
    const text = document.createElement("div");
    const tileTitle = document.createElement("strong");
    tileTitle.textContent = book.title;
    text.append(tileTitle);
    if (book.author) {
      const tileAuthor = document.createElement("em");
      tileAuthor.textContent = book.author;
      text.append(tileAuthor);
    }
    tile.append(label, text);
    cover.append(tile);
    const image = new Image();
    image.alt = "";
    image.decoding = "async";
    image.loading = "lazy";
    image.addEventListener("load", () => cover.classList.add("has-image"));
    image.addEventListener("error", () => image.remove());
    image.src = coverUrl(book);
    cover.append(image);
    return cover;
  }

  function renderBooks(books) {
    const list = document.querySelector("[data-books]");
    if (!list || !Array.isArray(books)) return;
    const fragment = document.createDocumentFragment();
    const cards = [];
    books.forEach((book) => {
      if (!book || typeof book.title !== "string") return;
      const number = String(cards.length + 1).padStart(2, "0");
      const tags = bookTags(book);
      const rating = bookRating(book.rating);
      const entry = document.createElement("article");
      entry.className = "book-card";
      const meta = document.createElement("div");
      meta.className = "book-meta";
      const label = document.createElement("p");
      label.className = "book-index";
      label.textContent = `${number} / ${tags.length ? tags.join(", ").toUpperCase() : "READING"}`;
      meta.append(label);
      if (rating) {
        const stars = document.createElement("p");
        stars.className = "book-rating";
        stars.setAttribute("role", "img");
        stars.setAttribute("aria-label", `${rating} out of 5`);
        const on = document.createElement("span");
        on.textContent = "★".repeat(rating);
        const off = document.createElement("span");
        off.className = "off";
        off.textContent = "☆".repeat(5 - rating);
        stars.append(on, off);
        meta.append(stars);
      }
      const title = document.createElement("h2");
      title.textContent = book.title;
      entry.append(buildCover(book, number), meta, title);
      if (book.author) {
        const author = document.createElement("p");
        author.className = "book-author";
        author.textContent = book.author;
        entry.append(author);
      }
      if (book.summary) {
        const summary = document.createElement("p");
        summary.className = "book-description";
        appendHighlightedText(summary, book.summary, book.highlight);
        entry.append(summary);
      }
      cards.push({ entry, tags, keys: tags.map((tag) => tag.toLowerCase()) });
      fragment.append(entry);
    });
    if (!cards.length) return;
    list.replaceChildren(fragment);
    setupBookFilters(cards);
  }

  function setupBookFilters(cards) {
    const tools = document.querySelector("[data-book-tools]");
    const filters = document.querySelector("[data-book-filters]");
    const status = document.querySelector("[data-book-status]");
    if (!tools || !filters) return;
    const labels = new Map();
    cards.forEach(({ tags }) => tags.forEach((tag) => {
      if (!labels.has(tag.toLowerCase())) labels.set(tag.toLowerCase(), tag);
    }));
    if (labels.size < 2) return;
    const buttons = [];
    function apply(key) {
      let shown = 0;
      cards.forEach(({ entry, keys }) => {
        const match = key === "" || keys.includes(key);
        entry.hidden = !match;
        if (match) shown += 1;
      });
      buttons.forEach(({ button, value }) => button.setAttribute("aria-pressed", String(value === key)));
      if (status) status.textContent = key === "" ? "" : `SHOWING ${shown} / ${cards.length}`;
    }
    const options = [["", "All", cards.length]].concat(
      Array.from(labels, ([key, name]) => [key, name, cards.filter(({ keys }) => keys.includes(key)).length]),
    );
    options.forEach(([value, name, total]) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "book-filter";
      button.append(document.createTextNode(name));
      const badge = document.createElement("span");
      badge.textContent = String(total);
      button.append(badge);
      button.addEventListener("click", () => apply(value));
      buttons.push({ button, value });
      filters.append(button);
    });
    tools.hidden = false;
    apply("");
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
    if (document.querySelector("[data-books]")) {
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
