using System.Globalization;
using System.IO.Compression;
using System.Security;
using System.Text;

namespace RosiNedelcheva.Api.Services;

public sealed class XlsxSheet
{
    public XlsxSheet(string name, IReadOnlyList<string> header, IReadOnlyList<double> widths)
    {
        Name = name;
        Header = header;
        Widths = widths;
    }

    public string Name { get; }
    public IReadOnlyList<string> Header { get; }
    public IReadOnlyList<double> Widths { get; }
    public List<IReadOnlyList<object?>> Rows { get; } = [];
    public IReadOnlyList<object?>? Footer { get; set; }
}

// Minimal Office Open XML workbook: inline strings, money cells with two decimals, bold header and footer.
public static class XlsxWriter
{
    private const int Bold = 1;
    private const int Money = 2;
    private const int BoldMoney = 3;

    public static byte[] Build(IReadOnlyList<XlsxSheet> sheets)
    {
        using var buffer = new MemoryStream();
        using (var zip = new ZipArchive(buffer, ZipArchiveMode.Create, leaveOpen: true))
        {
            Add(zip, "[Content_Types].xml", ContentTypes(sheets.Count));
            Add(zip, "_rels/.rels",
                "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\"><Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument\" Target=\"xl/workbook.xml\"/></Relationships>");
            Add(zip, "xl/workbook.xml", Workbook(sheets));
            Add(zip, "xl/_rels/workbook.xml.rels", WorkbookRels(sheets.Count));
            Add(zip, "xl/styles.xml", Styles());
            for (var index = 0; index < sheets.Count; index++)
            {
                Add(zip, $"xl/worksheets/sheet{index + 1}.xml", Sheet(sheets[index]));
            }
        }

        return buffer.ToArray();
    }

    private static void Add(ZipArchive zip, string path, string content)
    {
        var entry = zip.CreateEntry(path, CompressionLevel.Optimal);
        using var stream = entry.Open();
        var bytes = new UTF8Encoding(false).GetBytes(content);
        stream.Write(bytes);
    }

    private static string ContentTypes(int count)
    {
        var text = new StringBuilder("<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\"><Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/><Default Extension=\"xml\" ContentType=\"application/xml\"/><Override PartName=\"/xl/workbook.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml\"/><Override PartName=\"/xl/styles.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml\"/>");
        for (var index = 1; index <= count; index++)
        {
            text.Append($"<Override PartName=\"/xl/worksheets/sheet{index}.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml\"/>");
        }

        return text.Append("</Types>").ToString();
    }

    private static string Workbook(IReadOnlyList<XlsxSheet> sheets)
    {
        var text = new StringBuilder("<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><workbook xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\" xmlns:r=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships\"><sheets>");
        for (var index = 0; index < sheets.Count; index++)
        {
            text.Append($"<sheet name=\"{Escape(sheets[index].Name)}\" sheetId=\"{index + 1}\" r:id=\"rId{index + 1}\"/>");
        }

        return text.Append("</sheets></workbook>").ToString();
    }

    private static string WorkbookRels(int count)
    {
        var text = new StringBuilder("<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">");
        for (var index = 1; index <= count; index++)
        {
            text.Append($"<Relationship Id=\"rId{index}\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet\" Target=\"worksheets/sheet{index}.xml\"/>");
        }

        text.Append($"<Relationship Id=\"rId{count + 1}\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles\" Target=\"styles.xml\"/>");
        return text.Append("</Relationships>").ToString();
    }

    private static string Styles() =>
        "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><styleSheet xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\">"
        + "<numFmts count=\"1\"><numFmt numFmtId=\"164\" formatCode=\"#,##0.00\"/></numFmts>"
        + "<fonts count=\"2\"><font><sz val=\"11\"/><name val=\"Calibri\"/></font><font><b/><sz val=\"11\"/><name val=\"Calibri\"/></font></fonts>"
        + "<fills count=\"2\"><fill><patternFill patternType=\"none\"/></fill><fill><patternFill patternType=\"gray125\"/></fill></fills>"
        + "<borders count=\"1\"><border><left/><right/><top/><bottom/><diagonal/></border></borders>"
        + "<cellStyleXfs count=\"1\"><xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\"/></cellStyleXfs>"
        + "<cellXfs count=\"4\"><xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\" xfId=\"0\"/>"
        + "<xf numFmtId=\"0\" fontId=\"1\" fillId=\"0\" borderId=\"0\" xfId=\"0\" applyFont=\"1\"/>"
        + "<xf numFmtId=\"164\" fontId=\"0\" fillId=\"0\" borderId=\"0\" xfId=\"0\" applyNumberFormat=\"1\"/>"
        + "<xf numFmtId=\"164\" fontId=\"1\" fillId=\"0\" borderId=\"0\" xfId=\"0\" applyFont=\"1\" applyNumberFormat=\"1\"/></cellXfs>"
        + "<cellStyles count=\"1\"><cellStyle name=\"Normal\" xfId=\"0\" builtinId=\"0\"/></cellStyles>"
        + "</styleSheet>";

    private static string Sheet(XlsxSheet sheet)
    {
        var text = new StringBuilder("<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><worksheet xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\">");
        text.Append("<sheetViews><sheetView workbookViewId=\"0\"><pane ySplit=\"1\" topLeftCell=\"A2\" activePane=\"bottomLeft\" state=\"frozen\"/></sheetView></sheetViews>");
        if (sheet.Widths.Count > 0)
        {
            text.Append("<cols>");
            for (var index = 0; index < sheet.Widths.Count; index++)
            {
                text.Append($"<col min=\"{index + 1}\" max=\"{index + 1}\" width=\"{sheet.Widths[index].ToString(CultureInfo.InvariantCulture)}\" customWidth=\"1\"/>");
            }

            text.Append("</cols>");
        }

        text.Append("<sheetData>");
        var row = 1;
        AppendRow(text, row++, sheet.Header.Cast<object?>().ToList(), bold: true);
        foreach (var values in sheet.Rows)
        {
            AppendRow(text, row++, values, bold: false);
        }

        if (sheet.Footer is not null)
        {
            AppendRow(text, row, sheet.Footer, bold: true);
        }

        return text.Append("</sheetData></worksheet>").ToString();
    }

    private static void AppendRow(StringBuilder text, int row, IReadOnlyList<object?> values, bool bold)
    {
        text.Append($"<row r=\"{row}\">");
        for (var column = 0; column < values.Count; column++)
        {
            var reference = ColumnName(column) + row.ToString(CultureInfo.InvariantCulture);
            switch (values[column])
            {
                case null:
                    break;
                case decimal number:
                    text.Append($"<c r=\"{reference}\" s=\"{(bold ? BoldMoney : Money)}\"><v>{number.ToString(CultureInfo.InvariantCulture)}</v></c>");
                    break;
                case int number:
                    text.Append($"<c r=\"{reference}\"{(bold ? $" s=\"{Bold}\"" : "")}><v>{number.ToString(CultureInfo.InvariantCulture)}</v></c>");
                    break;
                default:
                    var value = Convert.ToString(values[column], CultureInfo.InvariantCulture) ?? "";
                    text.Append($"<c r=\"{reference}\" t=\"inlineStr\"{(bold ? $" s=\"{Bold}\"" : "")}><is><t xml:space=\"preserve\">{Escape(value)}</t></is></c>");
                    break;
            }
        }

        text.Append("</row>");
    }

    private static string ColumnName(int index)
    {
        var name = "";
        index += 1;
        while (index > 0)
        {
            var remainder = (index - 1) % 26;
            name = (char)('A' + remainder) + name;
            index = (index - 1) / 26;
        }

        return name;
    }

    private static string Escape(string value)
    {
        var clean = new string(value.Where(ch => ch is '\t' or '\n' or '\r' || !char.IsControl(ch)).ToArray());
        return SecurityElement.Escape(clean) ?? "";
    }
}
