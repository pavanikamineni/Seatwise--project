import PDFDocument from 'pdfkit';

/** Streams a one-page hall ticket PDF to res */
export function writeHallTicket(res, student, schedule) {
  const doc = new PDFDocument({ size: 'A4', margin: 50 });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="hall-ticket-${student.rollNo}.pdf"`);
  doc.pipe(res);

  doc.fontSize(20).font('Helvetica-Bold').text('SeatWise – Examination Hall Ticket', { align: 'center' });
  doc.moveDown(0.3).fontSize(10).font('Helvetica').fillColor('#555').text(`Generated on ${new Date().toLocaleString('en-IN')}`, { align: 'center' });
  doc.fillColor('#000').moveDown(1.5);

  const info = [
    ['Roll number', student.rollNo],
    ['Name', student.name],
    ['Branch', student.branch],
    ['Semester', String(student.semester)],
  ];
  doc.fontSize(11);
  for (const [k, v] of info) {
    doc.font('Helvetica-Bold').text(`${k}: `, { continued: true }).font('Helvetica').text(v);
  }
  doc.moveDown(1);

  // table
  const cols = [
    { h: 'Date', w: 70 },
    { h: 'Time', w: 80 },
    { h: 'Subject', w: 150 },
    { h: 'Building / Floor', w: 110 },
    { h: 'Hall', w: 50 },
    { h: 'Seat', w: 35 },
  ];
  let y = doc.y;
  const x0 = 50;
  const drawRow = (cells, bold) => {
    let x = x0;
    const h = 30;
    doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(9);
    cells.forEach((c, i) => {
      doc.rect(x, y, cols[i].w, h).stroke('#999');
      doc.fillColor('#000').text(c, x + 4, y + 6, { width: cols[i].w - 8, height: h - 8, ellipsis: true });
      x += cols[i].w;
    });
    y += h;
  };
  drawRow(cols.map((c) => c.h), true);
  const seated = schedule.filter((s) => s.seat);
  for (const s of seated) {
    drawRow([
      s.date,
      `${s.startTime}–${s.endTime}`,
      `${s.subjectCode} ${s.subjectName}`,
      `${s.seat.buildingCode} / ${s.seat.floor}`,
      s.seat.hall,
      s.seat.seat,
    ]);
  }
  if (!seated.length) {
    doc.font('Helvetica-Oblique').text('No published seat allocations yet.', x0, y + 8);
    y += 30;
  }

  doc.font('Helvetica').fontSize(9).fillColor('#333');
  doc.text(
    'Instructions: carry this ticket and your college ID card. Reach the hall 15 minutes early. Electronic devices are not allowed.',
    x0,
    y + 20,
    { width: 495 }
  );
  doc.text('Signature of candidate: ____________________        Controller of Examinations: ____________________', x0, y + 70);
  doc.end();
}
