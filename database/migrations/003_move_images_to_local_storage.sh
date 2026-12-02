#!/usr/bin/env bash
# Copies product images from Supabase into the uploads volume and rewrites their URLs.
# Run on the server from the project root, after the new backend container is up.
set -euo pipefail

set -a
source .env
set +a

sql() {
    docker exec -i tsw-mysql mysql -N -B -u"$DB_USER" -p"$DB_PASSWORD" "$DB_NAME" "$@"
}

tmp_dir=$(mktemp -d)
trap 'rm -rf "$tmp_dir"' EXIT

docker exec tsw-backend mkdir -p /app/uploads/products

urls=$(sql -e "
    SELECT photo FROM product WHERE photo LIKE '%supabase.co/storage/%'
    UNION
    SELECT image_url FROM product_image WHERE image_url LIKE '%supabase.co/storage/%'")

while IFS= read -r url <&3; do
    [ -z "$url" ] && continue

    file_name="${url##*/}"
    ext=""
    [[ "$file_name" == *.* ]] && ext=".${file_name##*.}"
    new_name="$(cat /proc/sys/kernel/random/uuid)${ext,,}"

    curl -fsSL "$url" -o "$tmp_dir/$new_name"
    chmod 644 "$tmp_dir/$new_name"
    docker cp "$tmp_dir/$new_name" "tsw-backend:/app/uploads/products/$new_name"
    docker exec -u root tsw-backend chown appuser:appuser "/app/uploads/products/$new_name"

    old_sql=${url//\'/\'\'}
    new_url="/uploads/products/$new_name"
    sql -e "
        UPDATE product SET photo = '$new_url' WHERE photo = '$old_sql';
        UPDATE product_image SET image_url = '$new_url' WHERE image_url = '$old_sql';"

    echo "$url -> $new_url"
done 3<<< "$urls"
