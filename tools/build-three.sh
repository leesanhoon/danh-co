#!/bin/bash
# Lần đầu: (cd tools && npm i --ignore-scripts)
set -e
cd "$(dirname "$0")"
node_modules/.bin/esbuild three-entry.js --bundle --minify --format=iife --global-name=THREE --outfile=../game/vendor/three.js
