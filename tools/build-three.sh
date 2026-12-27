#!/bin/bash
# Lần đầu: (cd tools && npm i --ignore-scripts)
set -e
cd "$(dirname "$0")"
node_modules/.bin/esbuild three-entry.js --bundle --minify --format=iife --global-name=THREE --define:import.meta.url=__dc --banner:js='var __dc=(self.document&&document.baseURI)||"http://x/";' --outfile=../game/vendor/three.js
