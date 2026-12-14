# Developers


This page explains the release process whereby installers are added to a Release on the project GitHub page.

Following an important update, increment the Application version in these files:

* Cargo.toml
* tauri.conf.json
* package.json 

Now tag the version (e.g., if the version was 0.2.8, the tag is v0.2.8)
and push to origin. This will trigger a new release. 

```bash
git add .
git commit -m "<whatever>"
git tag v<whatever>
git push origin v<whatever>
```

(e.g., `git push origin v0.5.129`)

If all goes well, this will add a new release with Mac, Windows, and Debian/Ubuntu installers.

### Git tags
Here are some tips for dealing with the tags.

1. Update the local tags
```bash
git fetch --prune --prune-tags origin
``` 
2. Show the available tags
```bash
git tag
```

3. Show latest tag
```bash
git describe --tags --abbrev=0
``` 

Note that we have run the following command
```bash
npm config set tag-version-prefix v
```



### Manual release
To create an installer locally (for the current OS), enter the following command
```bash
npm run tauri build
```

This will create an installer under ``src-tauri/target/release/bundle/``.