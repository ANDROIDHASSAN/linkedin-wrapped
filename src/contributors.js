// Contributors page: reads contributors.json and shows one card per person.
// To add yourself, add an entry to contributors.json (see CONTRIBUTING.md). No code needed.

const GITHUB_USER = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37})$/;
const LINKEDIN_URL = /^https:\/\/(www\.)?linkedin\.com\/in\/[A-Za-z0-9_%-]+\/?$/;

// Keeps only safe, valid fields. Returns null when the entry can't be shown.
export function cleanContributor(entry) {
  if (!entry || typeof entry.name !== "string" || !entry.name.trim()) return null;
  const github = GITHUB_USER.test(entry.github ?? "") ? entry.github : null;
  const linkedin = LINKEDIN_URL.test(entry.linkedin ?? "") ? entry.linkedin : null;
  if (!github && !linkedin) return null; // need at least one profile to link to
  return {
    name: entry.name.trim().slice(0, 60),
    github,
    linkedin,
    role: typeof entry.role === "string" ? entry.role.trim().slice(0, 40) : "Contributor",
  };
}

function link(href, text) {
  const a = document.createElement("a");
  a.href = href;
  a.textContent = text;
  a.rel = "noopener";
  return a;
}

function card(c) {
  const li = document.createElement("li");
  li.className = "person";
  let img;
  if (c.github) {
    img = document.createElement("img");
    img.src = `https://github.com/${c.github}.png?size=240`;
    img.alt = `Photo of ${c.name}`;
    img.width = img.height = 120;
    img.loading = "lazy";
  } else {
    img = document.createElement("span"); // no GitHub photo: show their initial instead
    img.className = "initial";
    img.textContent = c.name[0].toUpperCase();
    img.setAttribute("aria-hidden", "true");
  }
  const name = document.createElement("h2");
  name.textContent = c.name;
  const role = document.createElement("p");
  role.className = "role";
  role.textContent = c.role;
  const links = document.createElement("p");
  links.className = "links";
  if (c.github) links.append(link(`https://github.com/${c.github}`, "GitHub"));
  if (c.linkedin) links.append(link(c.linkedin, "LinkedIn"));
  li.append(img, name, role, links);
  return li;
}

const list = document.getElementById("people");
if (list) {
  fetch("contributors.json")
    .then((r) => r.json())
    .then((all) => {
      const people = all.map(cleanContributor).filter(Boolean);
      list.replaceChildren(...people.map(card));
      document.getElementById("count").textContent = people.length;
    })
    .catch((err) => {
      list.textContent = "Couldn't load contributors. Please open an issue on GitHub.";
      console.error(err);
    });
}
