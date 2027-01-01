      tune.up ??= { speed: 0, drift: 0 };
      for (let k of ["speed", "drift"]) {
        const level = tune.up[k],
          cost = window.DXPlay.upgradeCost(level);
        button(
          "options",
          k.toUpperCase() + " " + level + "/3" + (level < 3 ? " • " + cost + " coins" : ""),
          () => {
            if (level < 3 && window.DXPlay.spend(cost)) tune.up[k]++;
            menu();
          },
          level === 3,
        );
      }
      for (let k of ["power", "grip"]) {
        let l = document.createElement("label");
        l.textContent = k.toUpperCase();
        let r = document.createElement("input");
        r.type = "range";
        r.value = tune[k];
        r.oninput = () => {
          tune[k] = +r.value;
          persist();
          $("hint").textContent = k.toUpperCase() + "  " + r.value + "%";
        };
        r.onchange = applyPaint;
        l.append(r);
        $("options").append(l);
      }
      opt(
        "Sim tyres " + (tune.sim ? "ON" : "OFF"),
        "sim",
        !tune.sim,
      ).classList.toggle("active", !!tune.sim);
      opt(
        "Race lane assist " + (tune.assist ? "ON" : "OFF"),
        "assist",
        !tune.assist,
      ).classList.toggle("active", tune.assist);
