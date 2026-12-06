# Frequently asked questions

## Is my data safe? Where does my LinkedIn file go?

The `.xlsx` file is read in your browser and is never uploaded. The page downloads its libraries from the CDNs listed in `index.html`. Google sign-in is handled by Clerk; signing in sends account information to that service, but the LinkedIn export is not part of the sign-in request. If you choose **Share all cards on LinkedIn**, the finished collage and its personality/year are sent to Vercel to make a share link. The collage expires after 30 days and can be deleted in the same session.

## Do I need to log in to LinkedIn here?

No. The current site asks you to sign in with Google to unlock the upload controls. It never asks for your LinkedIn password.

## Is this made by LinkedIn?

No. LinkedIn Wrapped is an independent open-source project and is not affiliated with LinkedIn.

## Where do I get the analytics file?

Use the [step-by-step export guide](https://linkedin-wrapped-nine.vercel.app/#how-to-export). On LinkedIn, open Creator Analytics, choose the past 365 days, and export the `.xlsx` file.

## Why can't I paste my profile link?

The app uses the analytics file you download yourself. Reading profile links would require scraping, which the project has chosen not to build; see [What we will NOT build](../README.md#what-we-will-not-build).

## Why does the app show a partial year?

The current app does not label a partial export with text such as “Since March.” Its summaries are calculated from the rows present in your file, so an export that covers only part of the year may not represent a full year. Support for clearly identifying unusual or partial date ranges is tracked in [issue #13](https://github.com/ANDROIDHASSAN/linkedin-wrapped/issues/13).

## The Share button didn't attach my image. What should I do?

On a laptop, or a phone browser that cannot share image files, the app downloads the cards, copies the caption, and opens a LinkedIn post box in a new tab. Paste the caption and attach the downloaded images yourself. If your browser blocks the new tab, use the link the app shows.

## Can I use it on my phone?

Yes. You can upload the `.xlsx` file from your phone and swipe through the cards. If your browser cannot share the image directly, download it and attach it to your post.

## Is it free and open source?

Yes. The project is free to use, and its source code is available on [GitHub](https://github.com/ANDROIDHASSAN/linkedin-wrapped).

## How can I help build it?

Choose an open issue, read its prerequisites, and follow the [contribution guide](../CONTRIBUTING.md). You can also improve docs, report a bug with fake data, or help review the app on different devices.

## Does signing in upload my LinkedIn file or password?

No. Google sign-in is separate from LinkedIn. The file is read locally in your browser; the sign-in flow does not receive the file or your LinkedIn password.

## Can I use an export in another language?

The parser currently expects the English sheet names and headers. If your export uses different names, it may not work; the project is waiting for anonymized sheet and column names from other languages in [issue #24](https://github.com/ANDROIDHASSAN/linkedin-wrapped/issues/24).
