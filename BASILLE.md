# dashboard-homepage (Basille)

Fork de [gethomepage/homepage](https://github.com/gethomepage/homepage) via
[Erik-42/dashboard-homepage](https://github.com/Erik-42/dashboard-homepage),
avec un **overlay / plugin** qui regroupe les améliorations de
https://vitrine.basillecorp.dev/

## Source de vérité

```text
Cursor → git push origin (GitLab self-host)
       → miroirs → GitHub Erik-42/dashboard-homepage
                 → GitLab.com basille-corp-backup/dashboard-homepage
CI → staging AUTO → prod MANUALE (Play)
```

| | |
|---|---|
| Self-host | https://gitlab.basillecorp.dev/basille/apps/dashboard-homepage |
| Staging | https://dashboard-homepage.staging.basillecorp.dev |
| Prod cible | https://vitrine.basillecorp.dev (manuel) |
| Overlay | `overlay/` — drop-in `custom.css` + `custom.js` |

## Overlay (plugin)

Sur l’image officielle `ghcr.io/gethomepage/homepage` **sans rebuild** :

```bash
bash overlay/install.sh /chemin/vers/config
```

Sur cette image Basille (`Dockerfile.basille`), l’overlay est déjà copié dans `/app/config/`.

Détails : [overlay/README.md](overlay/README.md).

## Développement

```bash
git clone ssh://git@gitlab.basillecorp.dev:2222/basille/apps/dashboard-homepage.git
cd dashboard-homepage
bash ~/Documents/Dev/Serveur-OVH-Basille_corp/scripts/50-git-remotes-cursor.sh app basille/apps/dashboard-homepage
```

Branches protégées : `main`, `staging` (MR + pipeline vert).

## Glances

Voir `overlay/docker/glances.snippet.yml` (`/:/rootfs:ro`) et
`overlay/examples/widgets.glances.yaml` (`href` + `disk: /rootfs`).
