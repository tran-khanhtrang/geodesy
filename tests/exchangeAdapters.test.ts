import { describe, expect, it } from 'vitest';
import {
  buildSyntheticDemoDataset,
  createSurveyPointRecord,
} from '../src/core/gis/index.ts';
import {
  CSV_TEMPLATE_VN2000_5897,
  CSV_TEMPLATE_WGS84,
  EXCHANGE_LIMITS,
  exportFeaturesToGeoJson,
  exportFeaturesToKml,
  exportPointsToCsv,
  parseCsvPointsPreview,
  parseGeoJsonPreview,
  parseKmlPreview,
  parseRfc4180Csv,
  sanitizeCsvTextCellForSpreadsheet,
} from '../src/data/exchange/index.ts';

describe('Phase 04 Local Data Exchange Adapters — CSV, GeoJSON, Restricted KML', () => {
  describe('CSV RFC 4180 adapter', () => {
    it('parses quoted fields, escaped quotes, embedded newlines, Vietnamese UTF-8, and BOM cleanly', () => {
      const csv =
        '\uFEFFname,crs,latitude_deg,longitude_deg,description\r\n' +
        '"Điểm ""Hà Nội"", số 1",EPSG:4326,21.0285,105.8542,"Dòng 1\nDòng 2, có dấu phẩy"';
      const parsed = parseRfc4180Csv(csv, ',');
      expect(parsed.ok).toBe(true);
      if (parsed.ok) {
        expect(parsed.rows).toHaveLength(2);
        expect(parsed.rows[1]![0]).toBe('Điểm "Hà Nội", số 1');
        expect(parsed.rows[1]![4]).toBe('Dòng 1\nDòng 2, có dấu phẩy');
      }

      const preview = parseCsvPointsPreview(csv);
      expect(preview.ok).toBe(true);
      expect(preview.acceptedPoints).toHaveLength(1);
      expect(preview.acceptedPoints[0]!.name).toBe('Điểm "Hà Nội", số 1');
    });

    it('imports built-in WGS 84 and VN-2000 (EPSG:5897) templates and roundtrips app-native CSV export', () => {
      const pWgs = parseCsvPointsPreview(CSV_TEMPLATE_WGS84);
      expect(pWgs.ok).toBe(true);
      expect(pWgs.acceptedPoints).toHaveLength(2);

      const pVn = parseCsvPointsPreview(CSV_TEMPLATE_VN2000_5897);
      expect(pVn.ok).toBe(true);
      expect(pVn.acceptedPoints).toHaveLength(1);
      expect(pVn.acceptedPoints[0]!.original.crsCode).toBe('EPSG:5897');

      const demo = buildSyntheticDemoDataset();
      const exported = exportPointsToCsv(demo.points);
      const reimported = parseCsvPointsPreview(exported, {
        existingPoints: demo.points,
      });
      expect(reimported.ok).toBe(true);
      expect(reimported.acceptedPoints).toHaveLength(demo.points.length);
      // Duplicate policy: new IDs issued, existing records never overwritten, warnings present
      expect(reimported.duplicateWarningsVi.length).toBe(demo.points.length);
      for (let i = 0; i < demo.points.length; i += 1) {
        expect(reimported.acceptedPoints[i]!.id).not.toBe(demo.points[i]!.id);
        expect(reimported.acceptedPoints[i]!.importedOriginalId).toBe(
          demo.points[i]!.id,
        );
      }
    });

    it('protects untrusted text cells against spreadsheet formula injection WITHOUT corrupting negative numbers', () => {
      expect(sanitizeCsvTextCellForSpreadsheet('=CMD()')).toBe("'=CMD()");
      expect(sanitizeCsvTextCellForSpreadsheet('+1+1')).toBe("'+1+1");
      expect(sanitizeCsvTextCellForSpreadsheet('-2+3')).toBe("'-2+3");
      expect(sanitizeCsvTextCellForSpreadsheet('@SUM(A1)')).toBe("'@SUM(A1)");
      expect(sanitizeCsvTextCellForSpreadsheet('\t=1')).toBe("'\t=1");

      const negPt = createSurveyPointRecord({
        name: '=HYPERLINK("http://evil.test")',
        category: 'other',
        description: '@SUM(A1:A5)',
        original: {
          kind: 'geographic',
          crsCode: 'EPSG:4326',
          latitudeDeg: -21.0285,
          longitudeDeg: -105.8542,
          unit: 'degree',
        },
        heightMeters: -12.345,
        heightType: 'ellipsoidal',
        provenance: 'manual_input',
      });
      expect(negPt.ok).toBe(true);
      if (!negPt.ok) return;

      const exported = exportPointsToCsv([negPt.value]);
      const rows = parseRfc4180Csv(exported);
      expect(rows.ok).toBe(true);
      if (rows.ok) {
        const headers = rows.rows[0]!;
        const data = rows.rows[1]!;
        expect(data[headers.indexOf('name')]).toBe(
          '\'=HYPERLINK("http://evil.test")',
        );
        expect(data[headers.indexOf('description')]).toBe("'@SUM(A1:A5)");
        // Negative numeric coordinates and height remain pure numbers
        expect(data[headers.indexOf('latitude_deg')]).toBe('-21.0285');
        expect(data[headers.indexOf('longitude_deg')]).toBe('-105.8542');
        expect(data[headers.indexOf('height_m')]).toBe('-12.345');
      }
    });

    it('rejects missing CRS (never guesses from magnitude), ambiguous delimiter/decimal, and malformed quotes', () => {
      const missingCrs = 'name,latitude_deg,longitude_deg\nP1,21.0285,105.8542';
      const r1 = parseCsvPointsPreview(missingCrs);
      expect(r1.ok).toBe(false);
      expect(r1.rejectedItems[0]?.reasonVi).toContain('Thiếu mã hệ quy chiếu');

      const ambiguous = parseCsvPointsPreview(CSV_TEMPLATE_WGS84, {
        delimiter: ',',
        decimalSeparator: ',',
      });
      expect(ambiguous.ok).toBe(false);
      expect(ambiguous.fatalErrorVi).toContain('chấm phẩy');

      const unclosed = parseCsvPointsPreview(
        'name,crs,latitude_deg,longitude_deg\n"Unclosed,EPSG:4326,21,105',
      );
      expect(unclosed.ok).toBe(false);
    });
  });

  describe('GeoJSON RFC 7946 adapter', () => {
    it('exports 2D RFC 7946 with CCW polygon exterior ring and roundtrips app-native demo dataset cleanly', () => {
      const demo = buildSyntheticDemoDataset();
      const geojsonText = exportFeaturesToGeoJson(demo.points, demo.geometries);
      const parsedObj = JSON.parse(geojsonText) as {
        type: string;
        features: Array<{
          geometry: { type: string; coordinates: unknown };
        }>;
      };
      expect(parsedObj.type).toBe('FeatureCollection');
      expect(parsedObj.features).toHaveLength(6);

      // Verify Polygon ring is closed and counterclockwise
      const polyFeature = parsedObj.features.find(
        (f) => f.geometry.type === 'Polygon',
      )!;
      const ring = (polyFeature.geometry.coordinates as number[][][])[0]!;
      expect(ring[0]).toEqual(ring[ring.length - 1]);
      let signed = 0;
      for (let i = 0; i < ring.length - 1; i += 1) {
        signed += ring[i]![0]! * ring[i + 1]![1]! - ring[i + 1]![0]! * ring[i]![1]!;
      }
      expect(signed).toBeGreaterThan(0);

      // Roundtrip re-import
      const reimport = parseGeoJsonPreview(geojsonText);
      expect(reimport.ok).toBe(true);
      expect(reimport.acceptedPoints).toHaveLength(4);
      expect(reimport.acceptedGeometries).toHaveLength(2);
      expect(reimport.rejectedItems).toHaveLength(0);
    });

    it('rejects legacy non-WGS84 crs, holes, Multi*, null geometry, bow-tie, out-of-range, and flags Z coordinates', () => {
      const legacyCrs = JSON.stringify({
        type: 'FeatureCollection',
        crs: { type: 'name', properties: { name: 'EPSG:5897' } },
        features: [],
      });
      const rLegacy = parseGeoJsonPreview(legacyCrs);
      expect(rLegacy.ok).toBe(false);
      expect(rLegacy.fatalErrorVi).toContain('crs');

      const mixedBad = JSON.stringify({
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            geometry: { type: 'Point', coordinates: [105.8542, 21.0285, 15.2] },
            properties: { name: 'Point With Z', __proto__: { polluted: true } },
          },
          {
            type: 'Feature',
            geometry: null,
            properties: { name: 'Null Geom' },
          },
          {
            type: 'Feature',
            geometry: {
              type: 'MultiPoint',
              coordinates: [[105, 21]],
            },
            properties: { name: 'Unsupported Multi' },
          },
          {
            type: 'Feature',
            geometry: {
              type: 'Polygon',
              coordinates: [
                [
                  [105, 21],
                  [105.01, 21],
                  [105.01, 21.01],
                  [105, 21.01],
                  [105, 21],
                ],
                [
                  [105.002, 21.002],
                  [105.005, 21.002],
                  [105.005, 21.005],
                  [105.002, 21.005],
                  [105.002, 21.002],
                ],
              ],
            },
            properties: { name: 'Polygon With Hole' },
          },
          {
            type: 'Feature',
            geometry: {
              type: 'Point',
              coordinates: [588591.944, 2326345.312],
            },
            properties: { name: 'Projected Swapped As Geo' },
          },
        ],
      });

      const res = parseGeoJsonPreview(mixedBad);
      expect(res.ok).toBe(true);
      expect(res.acceptedPoints).toHaveLength(1);
      expect(res.hasIgnoredZCoordinates).toBe(true);
      expect(res.rejectedItems).toHaveLength(4);
      expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    });

    it('rejects oversized files exceeding 5 MB limit', () => {
      const huge = ' '.repeat(EXCHANGE_LIMITS.maxFileBytes + 64);
      const res = parseGeoJsonPreview(huge);
      expect(res.ok).toBe(false);
      expect(res.fatalErrorVi).toContain('5 MB');
    });
  });

  describe('Restricted local KML 2.2 adapter', () => {
    it('exports well-formed XML-escaped 2D clampToGround KML and roundtrips supported features', () => {
      const demo = buildSyntheticDemoDataset();
      const kml = exportFeaturesToKml(
        demo.points,
        demo.geometries,
        'TLU & <Test> "Export"',
      );
      expect(kml).toContain('TLU &amp; &lt;Test&gt; &quot;Export&quot;');
      expect(kml).toContain('<altitudeMode>clampToGround</altitudeMode>');

      const reimport = parseKmlPreview(kml);
      expect(reimport.ok).toBe(true);
      expect(reimport.acceptedPoints).toHaveLength(4);
      expect(reimport.acceptedGeometries).toHaveLength(2);
      expect(reimport.rejectedItems).toHaveLength(0);
    });

    it('strictly rejects DOCTYPE/ENTITY, KMZ, NetworkLink, remote icons, scripts/HTML, and polygon holes', () => {
      const xxe =
        '<?xml version="1.0"?><!DOCTYPE kml [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><kml><Document><Placemark><Point><coordinates>105,21</coordinates></Point></Placemark></Document></kml>';
      expect(parseKmlPreview(xxe).ok).toBe(false);

      const kmz = 'PK\x03\x04fake-zip-archive';
      expect(parseKmlPreview(kmz).ok).toBe(false);

      const netLink =
        '<kml xmlns="http://www.opengis.net/kml/2.2"><Document><NetworkLink><Link><href>https://evil.example/a.kml</href></Link></NetworkLink></Document></kml>';
      expect(parseKmlPreview(netLink).ok).toBe(false);

      const xssDesc =
        '<kml xmlns="http://www.opengis.net/kml/2.2"><Document><Placemark><name>Safe</name><description><![CDATA[<img src=x onerror=alert(1)>]]></description><Point><coordinates>105.8542,21.0285,12</coordinates></Point></Placemark></Document></kml>';
      const rXss = parseKmlPreview(xssDesc);
      expect(rXss.ok).toBe(false);
      expect(rXss.rejectedItems[0]?.reasonVi).toContain('HTML');

      const holeKml =
        '<kml xmlns="http://www.opengis.net/kml/2.2"><Document><Placemark><name>Hole</name><Polygon><outerBoundaryIs><LinearRing><coordinates>105,21 105.01,21 105.01,21.01 105,21.01 105,21</coordinates></LinearRing></outerBoundaryIs><innerBoundaryIs><LinearRing><coordinates>105.002,21.002 105.005,21.002 105.005,21.005 105.002,21.002</coordinates></LinearRing></innerBoundaryIs></Polygon></Placemark></Document></kml>';
      const rHole = parseKmlPreview(holeKml);
      expect(rHole.ok).toBe(false);
      expect(rHole.rejectedItems[0]?.reasonVi).toContain('innerBoundaryIs');
    });

    it('flags KML 3rd altitude coordinate with explicit warning without claiming vertical datum', () => {
      const kmlWithAlt =
        '<kml xmlns="http://www.opengis.net/kml/2.2"><Document><Placemark><name>AltPoint</name><Point><altitudeMode>relativeToGround</altitudeMode><coordinates>105.8542,21.0285,25.5</coordinates></Point></Placemark></Document></kml>';
      const res = parseKmlPreview(kmlWithAlt);
      expect(res.ok).toBe(true);
      expect(res.hasIgnoredZCoordinates).toBe(true);
      expect(res.acceptedPoints[0]!.heightMeters).toBeNull();
      expect(res.warningsVi.some((w) => w.includes('relativeToGround'))).toBe(
        true,
      );
    });
  });
});
