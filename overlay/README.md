# Overlay Vitrine — plugin pour Homepage (gethomepage)

Améliorations UI extraites de [vitrine.basillecorp.dev](https://vitrine.basillecorp.dev/) :
thème (dark / light / wcag), header (logo + méta), moniteurs Glances
(disques `/rootfs`, uptime sans barre), cadres colorés par catégorie,
barres de progression, sous-onglets Docker, voyants de statut.

## Installation sur l’image officielle

Homepage charge automatiquement `config/custom.css` et `config/custom.js`.

```bash
bash overlay/install.sh /chemin/vers/config
# puis redémarrer le conteneur Homepage (ou Revalidate)
```

Docker Compose (volume) :

```yaml
volumes:
  - ./overlay/config:/app/config:ro   # ou fusionner avec votre config existante
```

## Glances (disques hôte)

Voir `docker/glances.snippet.yml` et `examples/widgets.glances.yaml`.
Monter `/: /rootfs:ro` dans le conteneur Glances, puis `disk: /rootfs`.

## Fonctions liées à l’admin Basille

Certaines parties de `custom.js` appellent `/admin/...` (CRUD, scripts CI).
Sans le mini-backend admin, elles restent inertes (pas d’erreur bloquante).
