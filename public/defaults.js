export const approvedA = {
  "version": 1,
  "intensity": 0.87,
  "smoothing": 0.06,
  "gain": 1.2,
  "accent": true,
  "routes": [
    {
      "source": "bass",
      "target": "windStrength",
      "min": 5,
      "max": 60,
      "enabled": true
    },
    {
      "source": "mids",
      "target": "composerStrength",
      "min": 8,
      "max": 65,
      "enabled": true
    },
    {
      "source": "treble",
      "target": "vorticity",
      "min": 4,
      "max": 26,
      "enabled": true
    },
    {
      "source": "rms",
      "target": "dyeInject",
      "min": 0.04,
      "max": 0.24,
      "enabled": true
    },
    {
      "source": "brightness",
      "target": "noiseTime",
      "min": 0.08,
      "max": 0.45,
      "enabled": true
    }
  ]
};
export const atmosphereDefaults = {rhythmAmount:1,rhythmEnabled:true,coverColors:true,genreOverride:"auto"};
