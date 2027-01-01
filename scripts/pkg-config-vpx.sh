#!/bin/sh

root="$(cd "$(dirname "$0")/.." && pwd)"
prefix="${VPX_PREFIX:-$root/work/build-deps/prefix}"

case " $* " in
  *" --exists "*)
    exit 0
    ;;
  *" --modversion "*)
    echo "1.14.1"
    ;;
  *" --cflags "*)
    printf '%s\n' "-I'${prefix}/include'"
    ;;
  *" --libs "*)
    printf '%s\n' "-L'${prefix}/lib' -lvpx -lm -lpthread"
    ;;
  *" --variable=pc_path "*)
    echo "${prefix}/lib/pkgconfig"
    ;;
  *)
    exit 0
    ;;
esac
