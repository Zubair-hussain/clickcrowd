# Getting the site into Google

Google has no public tool that lets a program request indexing for ordinary pages. Its Indexing API is only for job postings and livestreams. You submit the site once in Search Console, and the sitemap does the rest.

1. Open [Search Console](https://search.google.com/search-console) and add a **URL prefix** property: `https://zubair-hussain.github.io/clickcrowd/`
2. Choose **HTML tag** and copy the code inside `content="…"`.
3. In GitHub open **Settings → Secrets and variables → Actions → Variables** and add `GOOGLE_SITE_VERIFICATION` with that code.
4. Run the **Website** workflow (Actions → Website → Run workflow), then press **Verify** in Search Console.
5. Under **Sitemaps** submit `sitemap.xml`.
6. Paste the home page address into the search bar at the top and press **Request indexing**. Do the same for `/case-studies/`, `/dataset/` and `/model/`.

The site already has what Google needs: one canonical address per page, titles and descriptions, a sitemap whose dates come from each page's last real commit, `Article` structured data on the case studies page, and `Dataset` structured data, which [Google Dataset Search](https://datasetsearch.research.google.com/) reads.

Bing and other engines that support [IndexNow](https://www.indexnow.org/) are told about changes automatically when the Website workflow runs.
