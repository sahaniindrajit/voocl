package audio

import (
	"encoding/binary"
	"errors"
	"testing"
	"unicode/utf16"
)

type fakeDefaults struct {
	ids []string
	err error
}

func (f fakeDefaults) preferred() ([]string, error) { return f.ids, f.err }

func TestChooseDefault(t *testing.T) {
	laptop := endpoint{key: "{0.0.1.00000000}.{laptop}", name: "Microphone Array", index: 0}
	headset := endpoint{key: "{0.0.1.00000000}.{headset}", name: "Headset Microphone", index: 1}
	listed := []endpoint{laptop, headset}
	broken := errors.New("broken")
	tests := []struct {
		name     string
		defaults fakeDefaults
		listErr  error
		want     endpoint
		wantOK   bool
		wantErr  error
		wantList bool
	}{
		{"headset is the communications default", fakeDefaults{ids: []string{headset.key, laptop.key}}, nil, headset, true, nil, true},
		{"only a console default", fakeDefaults{ids: []string{laptop.key}}, nil, laptop, true, nil, true},
		{"communications default isn't listed", fakeDefaults{ids: []string{"{gone}", laptop.key}}, nil, laptop, true, nil, true},
		{"nothing listed matches", fakeDefaults{ids: []string{"{gone}"}}, nil, endpoint{}, false, nil, true},
		{"system has no preference", fakeDefaults{}, nil, endpoint{}, false, nil, false},
		{"system can't tell", fakeDefaults{err: broken}, nil, endpoint{}, false, broken, false},
		{"list fails", fakeDefaults{ids: []string{laptop.key}}, broken, endpoint{}, false, broken, true},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			listedNow := false
			got, ok, err := chooseDefault(tt.defaults, func() ([]endpoint, error) {
				listedNow = true
				return listed, tt.listErr
			})
			if got != tt.want || ok != tt.wantOK || !errors.Is(err, tt.wantErr) {
				t.Errorf("chooseDefault() = %+v, %v, %v, want %+v, %v, %v", got, ok, err, tt.want, tt.wantOK, tt.wantErr)
			}
			if listedNow != tt.wantList {
				t.Errorf("listed microphones: %v, want %v", listedNow, tt.wantList)
			}
		})
	}
}

func TestWideString(t *testing.T) {
	encode := func(s string, size int) []byte {
		b := make([]byte, size)
		for i, u := range utf16.Encode([]rune(s)) {
			binary.LittleEndian.PutUint16(b[2*i:], u)
		}
		return b
	}
	tests := []struct {
		name string
		in   []byte
		want string
	}{
		{"endpoint ID", encode("{0.0.1.00000000}.{6a1c2f4e-9b1d-4c3a-8f00-123456789abc}", 256), "{0.0.1.00000000}.{6a1c2f4e-9b1d-4c3a-8f00-123456789abc}"},
		{"not ASCII", encode("Mikrofon ü", 64), "Mikrofon ü"},
		{"empty", make([]byte, 16), ""},
		{"no terminator", encode("ab", 4), "ab"},
		{"odd length", append(encode("ab", 4), 'x'), "ab"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := wideString(tt.in); got != tt.want {
				t.Errorf("wideString() = %q, want %q", got, tt.want)
			}
		})
	}
}

// TestSystemDefaults asks the real system. CI machines often have no
// microphone, which must not be an error.
func TestSystemDefaults(t *testing.T) {
	ids, err := systemDefaults{}.preferred()
	if err != nil {
		t.Fatalf("preferred() = %v", err)
	}
	t.Logf("%d default microphones", len(ids))
}
