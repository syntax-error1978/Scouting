#!/bin/bash
# Update de scouting-app vanaf GitHub main
set -e
WORK=$(mktemp -d)
trap "rm -rf $WORK" EXIT
GIT_SSH_COMMAND="ssh -i $HOME/.ssh/scouting_deploy_key -o IdentitiesOnly=yes" \
  git clone -q --depth 1 git@github.com:syntax-error1978/Scouting.git "$WORK/repo"
sudo cp "$WORK/repo"/index.html "$WORK/repo"/app.js "$WORK/repo"/sync.js "$WORK/repo"/style.css "$WORK/repo"/sw.js "$WORK/repo"/manifest.webmanifest /var/www/scouting/
sudo cp -r "$WORK/repo"/icons /var/www/scouting/
sudo chown -R caddy:caddy /var/www/scouting
echo "Scouting-app geüpdatet."
