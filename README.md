# Calculatrice scientifique iframe-ready

Cette calculatrice fonctionne en HTML/CSS/JS pur, sans dependances, pour etre hebergee facilement puis integree dans une `iframe`.

## Fonctions incluses

- Operations classiques: `+`, `-`, `*`, `/`, `%`, `^`
- Fonctions scientifiques: `sin`, `cos`, `tan`, `asin`, `acos`, `atan`, `sqrt`, `ln`, `log`, `abs`, `exp`, `floor`, `ceil`, `round`
- Constantes: `pi`, `e`, `Ans`
- Factorielle `!`
- Mode `DEG` / `RAD`
- Historique local et memoire
- Support clavier

## Lancer localement

Ouvrez simplement [index.html](C:\Users\mcoupin\OneDrive - Ecole de Management de Normandie\Documents\New project\index.html) dans un navigateur.

## Integration iframe

Exemple simple:

```html
<iframe
  src="https://votre-domaine/calculatrice/index.html"
  title="Calculatrice scientifique"
  width="100%"
  height="820"
  style="border:0; max-width:980px;"
  loading="lazy"
></iframe>
```

La page envoie aussi un message `postMessage` au parent avec ce format:

```js
{
  type: "scientific-calculator:resize",
  height: 812
}
```

Exemple cote page parente pour ajuster la hauteur:

```html
<iframe id="calc-frame" src="https://votre-domaine/calculatrice/index.html" style="width:100%;border:0;"></iframe>
<script>
  window.addEventListener("message", (event) => {
    if (event.data?.type === "scientific-calculator:resize") {
      document.getElementById("calc-frame").style.height = `${event.data.height}px`;
    }
  });
</script>
```

Vous pouvez aussi pousser une expression dans la calculatrice:

```js
document.getElementById("calc-frame").contentWindow.postMessage(
  { type: "scientific-calculator:set-expression", expression: "sin(45)^2+cos(45)^2" },
  "*"
);
```
