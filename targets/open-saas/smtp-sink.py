# A local SMTP sink for the open-saas hunt: accepts and drops every message.
# smtpd calls socket.getfqdn() for each connection, which can take seconds on
# macOS, so it is replaced with a fixed name. Python 3.9 still ships smtpd.
import asyncore
import smtpd
import socket

socket.getfqdn = lambda *args: "localhost"


class Sink(smtpd.SMTPServer):
    def process_message(self, *args, **kwargs):
        return None


Sink(("127.0.0.1", 2525), None)
asyncore.loop()
