# Shared by backup.sh, restore.sh and restore_rehearsal.sh (U9-05; SEC-DAT-06, NFR-REL-05).
# Backups are encrypted with AES-256-CBC (key from PBKDF2, 600000 rounds, random salt) and authenticated with an
# HMAC-SHA-256 over the ciphertext, which is checked before anything is decrypted. The secret is one line of a key file
# that stays OFF the backup disk (copy it offline). Needs only `openssl`.

die() { echo "backup: $*" >&2; exit 1; }

# a file or folder with any permission for group or others (the mode string, which is the same on Linux and macOS)
tb_loose() { [ "$(ls -ld "$1" | cut -c5-10)" != '------' ]; }

tb_need_key() {
  [ -n "${BACKUP_KEY_FILE:-}" ] || die "set BACKUP_KEY_FILE to the key file (create one with: umask 077; openssl rand -base64 48 > FILE)"
  [ -s "$BACKUP_KEY_FILE" ] || die "key file $BACKUP_KEY_FILE is missing or empty"
  ! tb_loose "$BACKUP_KEY_FILE" || die "key file $BACKUP_KEY_FILE is readable by others: chmod 600 it"
}

tb_need_dir() {
  [ -n "${BACKUP_DIR:-}" ] || die "BACKUP_DIR is not set"
  [ -d "$BACKUP_DIR" ] || mkdir -p "$BACKUP_DIR"
  chmod 700 "$BACKUP_DIR"
}

# one line for every action: UTC time, who, what, which file (never a key or a content)
tb_log() { printf '%s %s %s %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$(id -un)" "$1" "${2:-}" >> "$BACKUP_DIR/backup.log"; }

tb_mackey() { printf 'tb-backup-mac:%s' "$(head -n 1 "$BACKUP_KEY_FILE")" | openssl dgst -sha256 -r | cut -d' ' -f1; }
tb_mac() { openssl dgst -sha256 -mac HMAC -macopt "hexkey:$(tb_mackey)" -r "$1" | cut -d' ' -f1; }

# tb_encrypt PLAIN OUT: writes OUT (ciphertext) and OUT.mac
tb_encrypt() {
  ( umask 077
    openssl enc -aes-256-cbc -pbkdf2 -iter 600000 -salt -pass "file:$BACKUP_KEY_FILE" -in "$1" -out "$2" || exit 1
    tb_mac "$2" > "$2.mac" )
}

# tb_decrypt IN OUT: refuses a file whose HMAC does not match, then decrypts
tb_decrypt() {
  [ -f "$1.mac" ] || die "$1.mac is missing"
  [ "$(cat "$1.mac")" = "$(tb_mac "$1")" ] || die "$1 failed its integrity check (wrong key or the file was changed)"
  ( umask 077; openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -pass "file:$BACKUP_KEY_FILE" -in "$1" -out "$2" ) || die "could not decrypt $1"
}

# seconds since 1970 of a stamp such as 20261129T023000Z (GNU date or BSD date)
tb_epoch() {
  s=$1; iso="${s%%T*}"; t="${s#*T}"; t="${t%Z}"
  d="${iso%????}-$(echo "$iso" | cut -c5-6)-${iso#??????}"; hms="$(echo "$t" | cut -c1-2):$(echo "$t" | cut -c3-4):$(echo "$t" | cut -c5-6)"
  date -u -d "$d $hms" +%s 2>/dev/null || date -u -j -f '%Y-%m-%d %H:%M:%S' "$d $hms" +%s
}
tb_weekday() { date -u -d "@$1" +%u 2>/dev/null || date -u -r "$1" +%u; }

# keep every backup of the last 14 days and the Sunday backups of the last 8 weeks (DV-64); delete the rest
tb_prune() {
  now=$(date -u +%s)
  for f in "$BACKUP_DIR"/tb-*.db.enc; do
    [ -e "$f" ] || continue
    stamp=$(basename "$f" .db.enc); stamp=${stamp#tb-}
    e=$(tb_epoch "$stamp") || continue
    age=$(( (now - e) / 86400 ))
    keep=no
    [ "$age" -lt 14 ] && keep=yes
    [ "$age" -lt 56 ] && [ "$(tb_weekday "$e")" = 7 ] && keep=yes
    if [ "$keep" = no ]; then
      rm -f "$BACKUP_DIR/tb-$stamp".*; tb_log prune "tb-$stamp"
    fi
  done
}
