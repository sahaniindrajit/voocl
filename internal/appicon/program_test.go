package appicon

import (
	"bytes"
	"debug/pe"
	"encoding/binary"
	"errors"
	"image"
	"image/color"
	"image/png"
	"os"
	"path/filepath"
	"testing"
)

// picture returns a PNG file of one color.
func picture(t *testing.T, size int, c color.Color) []byte {
	t.Helper()
	img := image.NewNRGBA(image.Rect(0, 0, size, size))
	for i := range size * size {
		img.Set(i%size, i/size, c)
	}
	var out bytes.Buffer
	if err := png.Encode(&out, img); err != nil {
		t.Fatal(err)
	}
	return out.Bytes()
}

func write(t *testing.T, data []byte, path ...string) string {
	t.Helper()
	file := filepath.Join(path...)
	if err := os.MkdirAll(filepath.Dir(file), 0o700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(file, data, 0o600); err != nil {
		t.Fatal(err)
	}
	return file
}

func le(values ...any) []byte {
	var out bytes.Buffer
	for _, v := range values {
		_ = binary.Write(&out, binary.LittleEndian, v) // only fails for types without a size
	}
	return out.Bytes()
}

// program makes a program with these resources: an icon group with the ID 1 and
// the images it names, which get the IDs from 1.
func program(group []byte, images ...[]byte) []byte {
	const address = 0x1000
	folder := func(n int) []byte { return le(uint32(0), uint32(0), uint32(0), uint16(0), uint16(n)) }
	all := append([][]byte{group}, images...)
	n := len(images)
	// The kinds, the names of each kind, a language for each, and where the data is.
	groupNames := 16 + 2*8
	imageNames := groupNames + 16 + 8
	languages := imageNames + 16 + 8*n
	leaves := languages + 24*len(all)
	data := leaves + 16*len(all)
	const sub = uint32(1 << 31)
	out := folder(2)
	out = append(out, le(uint32(kindIcon), sub|uint32(imageNames), uint32(kindIconGroup), sub|uint32(groupNames))...)
	out = append(out, folder(1)...)
	out = append(out, le(uint32(1), sub|uint32(languages))...)
	out = append(out, folder(n)...)
	for i := range n {
		out = append(out, le(uint32(i+1), sub|uint32(languages+24*(i+1)))...)
	}
	for i := range all {
		out = append(out, folder(1)...)
		out = append(out, le(uint32(1033), uint32(leaves+16*i))...)
	}
	at := data
	for _, d := range all {
		out = append(out, le(uint32(address+at), uint32(len(d)), uint32(0), uint32(0))...)
		at += len(d)
	}
	out = append(out, bytes.Join(all, nil)...)

	dos := make([]byte, 0x40)
	copy(dos, "MZ")
	dos[0x3c] = 0x40
	header := le([]byte("PE\x00\x00"), pe.FileHeader{Machine: pe.IMAGE_FILE_MACHINE_AMD64, NumberOfSections: 1})
	start := uint32(len(dos) + len(header) + 40)
	section := pe.SectionHeader32{
		Name: [8]uint8([]byte(".rsrc\x00\x00\x00")), VirtualSize: uint32(len(out)), VirtualAddress: address,
		SizeOfRawData: uint32(len(out)), PointerToRawData: start,
	}
	return bytes.Join([][]byte{dos, header, le(section), out}, nil)
}

type groupImage struct{ size, bits int }

func iconGroup(images ...groupImage) []byte {
	out := le(uint16(0), uint16(1), uint16(len(images)))
	for i, m := range images {
		out = append(out, le(uint8(m.size), uint8(m.size), uint8(0), uint8(0), uint16(1), uint16(m.bits), uint32(0), uint16(i+1))...)
	}
	return out
}

func bitmap(width, bits int, palette, pixels, mask []byte) []byte {
	out := le(uint32(40), int32(width), int32(2*width), uint16(1), uint16(bits), make([]byte, 16), uint32(len(palette)/4), uint32(0))
	return bytes.Join([][]byte{out, palette, pixels, mask}, nil)
}

func colorAt(t *testing.T, data []byte, x, y int) color.NRGBA {
	t.Helper()
	img, err := png.Decode(bytes.NewReader(data))
	if err != nil {
		t.Fatal(err)
	}
	return color.NRGBAModel.Convert(img.At(x, y)).(color.NRGBA)
}

var (
	red  = color.NRGBA{R: 255, A: 255}
	blue = color.NRGBA{B: 255, A: 255}
)

func TestFromProgram(t *testing.T) {
	// Two by two pixels, from the bottom left: red, blue, then blue, red.
	mixed := []byte{0, 0, 255, 255, 255, 0, 0, 255, 255, 0, 0, 255, 0, 0, 255, 0}
	palette := []byte{0, 0, 255, 0, 255, 0, 0, 0}
	tests := map[string]struct {
		file       []byte
		x, y, size int
		want       color.NRGBA
	}{
		"just large enough": {
			program(iconGroup(groupImage{16, 32}, groupImage{64, 32}, groupImage{0, 32}),
				picture(t, 16, blue), picture(t, 64, red), picture(t, 256, blue)), 0, 0, 64, red,
		},
		"made smaller":         {program(iconGroup(groupImage{0, 32}), picture(t, 256, red)), 5, 5, 64, red},
		"with the most colors": {program(iconGroup(groupImage{32, 4}, groupImage{32, 32}), picture(t, 32, blue), picture(t, 32, red)), 0, 0, 32, red},
		"32 bits":              {program(iconGroup(groupImage{2, 32}), bitmap(2, 32, nil, mixed, make([]byte, 8))), 0, 1, 2, red},
		"32 bits, see-through": {program(iconGroup(groupImage{2, 32}), bitmap(2, 32, nil, mixed, make([]byte, 8))), 1, 0, 2, color.NRGBA{R: 255}},
		"24 bits with a mask": {
			program(iconGroup(groupImage{1, 24}), bitmap(1, 24, nil, []byte{0, 0, 255, 0}, []byte{0x80, 0, 0, 0})), 0, 0, 1, color.NRGBA{},
		},
		"1 bit":  {program(iconGroup(groupImage{2, 1}), bitmap(2, 1, palette, []byte{0x40, 0, 0, 0, 0x80, 0, 0, 0}, make([]byte, 8))), 1, 1, 2, blue},
		"4 bits": {program(iconGroup(groupImage{2, 4}), bitmap(2, 4, palette, []byte{0x01, 0, 0, 0, 0x10, 0, 0, 0}, make([]byte, 8))), 0, 0, 2, blue},
	}
	for name, tt := range tests {
		t.Run(name, func(t *testing.T) {
			data, err := FromProgram(write(t, tt.file, t.TempDir(), "app.exe"))
			if err != nil {
				t.Fatal(err)
			}
			if c, err := png.DecodeConfig(bytes.NewReader(data)); err != nil || c.Width != tt.size {
				t.Fatalf("%d pixels wide, %v, want %d", c.Width, err, tt.size)
			}
			if got := colorAt(t, data, tt.x, tt.y); got != tt.want {
				t.Errorf("color = %v, want %v", got, tt.want)
			}
		})
	}
}

func TestFromProgramWithoutIcon(t *testing.T) {
	t.Setenv("SystemRoot", "")
	if _, err := FromProgram(write(t, program(iconGroup()), t.TempDir(), "app.exe")); !errors.Is(err, ErrNone) {
		t.Errorf("error = %v, want ErrNone", err)
	}
	if _, err := FromProgram(write(t, []byte("text"), t.TempDir(), "app.exe")); err == nil {
		t.Error("no error for a file that isn't a program")
	}
}

func TestSystemPrograms(t *testing.T) {
	root := t.TempDir()
	t.Setenv("SystemRoot", root)
	write(t, program(iconGroup(groupImage{32, 32}), picture(t, 32, red)), root, "SystemResources", "notepad.exe.mun")
	data, err := FromProgram(write(t, program(iconGroup()), root, "notepad.exe"))
	if err != nil || colorAt(t, data, 0, 0) != red {
		t.Errorf("FromProgram() = %d bytes, %v", len(data), err)
	}
}

func TestStoreApps(t *testing.T) {
	dir := t.TempDir()
	write(t, []byte(`<?xml version="1.0"?><Package xmlns="a" xmlns:uap="b"><Properties><Logo>Assets\Store.png</Logo></Properties><Applications>
		<Application Executable="app\Chat.exe"><uap:VisualElements Square44x44Logo="Assets\Small.png"/></Application>
		<Application Executable="Other.exe"><uap:VisualElements Square44x44Logo="Assets\Missing.png"/></Application></Applications></Package>`),
		dir, "AppxManifest.xml")
	write(t, picture(t, 44, blue), dir, "Assets", "Small.scale-100.png")
	write(t, picture(t, 48, red), dir, "Assets", "Small.targetsize-48_altform-unplated.png")
	write(t, picture(t, 256, blue), dir, "Assets", "Small.scale-100_contrast-black.png")
	write(t, picture(t, 88, blue), dir, "Assets", "SmallWide.png")
	write(t, picture(t, 50, blue), dir, "Assets", "Store.png")
	for program, want := range map[string]color.NRGBA{filepath.Join("app", "Chat.exe"): red, "Other.exe": blue} {
		data, err := FromProgram(write(t, []byte("MZ"), dir, program))
		if err != nil {
			t.Errorf("%s: %v", program, err)
		} else if got := colorAt(t, data, 0, 0); got != want {
			t.Errorf("%s: color = %v, want %v", program, got, want)
		}
	}
}

// FuzzFromProgram makes sure that a damaged program can't crash Voocl.
func FuzzFromProgram(f *testing.F) {
	f.Add(program(iconGroup(groupImage{2, 32}), bitmap(2, 32, nil, make([]byte, 16), make([]byte, 8))))
	f.Add(program(iconGroup(groupImage{2, 1}), bitmap(2, 1, make([]byte, 8), make([]byte, 8), make([]byte, 8))))
	f.Add(program(iconGroup(groupImage{2, 8}), bitmap(2, 8, make([]byte, 8), make([]byte, 8), nil)))
	path := filepath.Join(f.TempDir(), "app.exe")
	f.Fuzz(func(t *testing.T, data []byte) {
		if err := os.WriteFile(path, data, 0o600); err != nil {
			t.Fatal(err)
		}
		_, _ = fromFile(path)
	})
}
