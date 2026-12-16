// Pegar este código en la consola del navegador (F12 -> Console)
// estando en la pestaña de Comentarios de la publicación de Instagram.
// Luego haz scroll por los comentarios y al finalizar ejecuta: descargarCSV()

(() => {
  const recolectados = new Map();

  function escanear() {
    const imgs = Array.from(document.querySelectorAll("img")).filter((img) => {
      const w = img.clientWidth || img.width;
      return img.src && w >= 24 && w <= 56 && !img.src.includes("emoji");
    });

    imgs.forEach((img) => {
      let fila = img.parentElement;
      let encontrada = null;
      for (let i = 0; i < 10 && fila; i++) {
        const txt = fila.innerText || "";
        const matches = txt.match(/\b(Responder|Reply)\b/gi);
        if (matches && matches.length === 1) {
          encontrada = fila;
          break;
        }
        fila = fila.parentElement;
      }
      if (!encontrada) return;

      const links = Array.from(encontrada.querySelectorAll("a[href]"));
      const linkAutor = links.find((a) => {
        const t = a.textContent.trim();
        return t && !t.startsWith("@") && !t.includes(" ");
      });

      const rawLines = (encontrada.innerText || "")
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean);

      const user = (linkAutor?.textContent || rawLines[0]?.split(/\s+/)[0] || "").trim();
      if (!user) return;

      let lineas = rawLines.filter(
        (l) =>
          l.toLowerCase() !== user.toLowerCase() &&
          !/^(\d+\s*(s|m|h|d|sem|w)|(\d+\s*(Me gusta|likes?))|Responder|Reply|Ver traducción|See translation)$/i.test(l)
      );

      if (lineas[0] && lineas[0].toLowerCase().startsWith(user.toLowerCase())) {
        lineas[0] = lineas[0].slice(user.length).trim();
      }
      lineas = lineas
        .map((l) => l.replace(/\b\d+\s*(s|m|h|d|sem|w)\b.*?(Responder|Reply)\s*$/i, "").trim())
        .filter(Boolean);

      const comment = lineas.join(" ").trim();
      if (!comment) return;

      const clave = `${user.toLowerCase()}|${comment}`;
      if (!recolectados.has(clave)) {
        recolectados.set(clave, {
          username: `@${user.replace(/^@/, "")}`,
          comment,
          avatar: img.src,
        });
      }
    });

    console.log(`Comentarios capturados: ${recolectados.size}`);
  }

  const timer = setInterval(escanear, 1200);
  escanear();

  window.descargarCSV = () => {
    clearInterval(timer);
    escanear();
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lineas = ["username,comment,avatar"];
    for (const r of recolectados.values()) {
      lineas.push([esc(r.username), esc(r.comment), esc(r.avatar)].join(","));
    }
    const blob = new Blob(["\uFEFF" + lineas.join("\n")], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "comentarios-instagram.csv";
    a.click();
    console.log(`Descargado CSV con ${recolectados.size} comentarios.`);
  };

  console.log("Escaneando... Haz scroll por los comentarios y al terminar ejecuta descargarCSV()");
})();
