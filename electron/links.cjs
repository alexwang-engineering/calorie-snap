/** Only web pages may be handed to the system: other schemes can open files or start programs. */
function isWebLink(url) {
  return URL.canParse(url) && ['http:', 'https:'].includes(new URL(url).protocol)
}

module.exports = { isWebLink }
