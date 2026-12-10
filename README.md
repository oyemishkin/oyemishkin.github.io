# Personal website

A small static website prepared for GitHub Pages. You can edit and preview it on your computer before you publish anything. It includes a homepage, a book recommendations page, and a posts page.

## Edit and preview before publishing

Keep this folder on your computer while you work. Nothing becomes public until you upload it to a public repository and turn on GitHub Pages.

### Edit the content

- `data/site.json` — name, bio, image, links, homepage ideas, and optional red phrase highlights
- `data/books.json` — book titles, authors, descriptions, and optional red phrase highlights
- `data/posts.json` — posts to show on the posts page, including optional red phrase highlights; it starts empty
- `index.html`, `books.html`, and `posts.html` — page structure and labels
- `style.css` — colors, layout, and visual effects
- `artwork.png` — current homepage image

The text and links in the JSON files are the content used by the live site. Edit them with a plain text editor. Keep the quotation marks and commas in place. The built-in HTML text is a fallback for direct file previews.

### Preview the pages

The browser needs a local web server to load the JSON content files. From this folder, open PowerShell and run:

```powershell
python -m http.server 8000
```

Then open [http://localhost:8000](http://localhost:8000). Use the **Books** and **Posts** links to check those pages too. To stop the preview server, return to PowerShell and press `Ctrl+C`.

Make changes, refresh the browser, and repeat until you’re happy. You can leave the name and contact placeholders in place while you design; replace them before publishing.

## Publish when you’re ready

GitHub Pages is public on the internet. Review your name, email, social links, and all page content before turning it on.

1. On GitHub, create a new **public** repository named `YOUR-USERNAME.github.io`, replacing `YOUR-USERNAME` with your GitHub username. For example, username `octocat` uses repository `octocat.github.io`.
2. In the new repository, choose **Add file → Upload files**. Upload the *contents* of this `personal-site` folder so `index.html` is at the repository root. Include the `data/` and `fonts/` folders and the `.pages.yml` file. Don’t upload only the enclosing folder.
3. Commit the uploaded files to the `main` branch.
4. Open **Settings → Pages** in the repository.
5. Under **Build and deployment**, choose **Deploy from a branch**. Select `main` and `/(root)`, then save.
6. Wait for the Pages deployment to finish. Your site will be at `https://YOUR-USERNAME.github.io/`.

GitHub may take a few minutes to publish the first version. The [GitHub Pages quickstart](https://docs.github.com/en/pages/quickstart) and [uploading files](https://docs.github.com/en/repositories/working-with-files/managing-files/adding-a-file) pages have screenshots of these steps.

## Update the published site with the CMS

The repository includes `.pages.yml`, which tells Pages CMS how to edit the content files. The CMS is optional; you can keep editing files on your computer and upload changes manually.

1. After uploading the site repository, visit [Pages CMS](https://app.pagescms.org/) and sign in with GitHub.
2. Select your website repository and authorize the Pages CMS GitHub App for it.
3. Open the project. Edit **Homepage and links**, **Book recommendations**, or **Posts**.
4. Save. The CMS commits the change to GitHub, and GitHub Pages republishes the site.

Pages CMS stores the content in the repository and saves edits as GitHub commits; see the [Pages CMS overview](https://pagescms.org/docs/). You can also use Pages CMS with a connected repository before enabling GitHub Pages, then publish only after you’re ready.

The optional **Red text fragment** fields color a short fragment inside a word in the site’s condensed italic text. Leave a field blank to show that content without a red accent.

## Included assets

- `fonts/OareSans-Oblique.woff2` is Oare Sans Oblique, used by the site and distributed under the SIL Open Font License. The license is included as `OFL.txt`.
- `artwork.png` is the painting supplied for the homepage.
